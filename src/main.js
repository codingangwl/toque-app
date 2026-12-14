import './style.css';
import { loadReviews, isPending } from './reviews.js';
import {
  getRecord, setRecord, runMigrations, storageHealth, loadPilot, savePilot, loadSettings, saveSettings,
  clearAllData, snapshotAll, restoreSnapshot, requestPersistentStorage, KEYS,
} from './storage.js';
import {
  renderSummary, renderList, renderFilters, renderMessage, renderNotices, showToast, STATUS_LABELS,
} from './ui.js';
import { initReviewForm, initDataPanel, renderPilotStats, renderLastBackup } from './pilot-ui.js';
import { isIOSDevice, isStandalone, isEntryBlocked } from './platform.js';
import {
  validateReviewInput, createPilotReview, updatePilotReview, setPilotStatus, setPilotFeedback,
  setPilotFeedbackNote, toCardModel, feedbackStats, localDay,
} from './pilot.js';
import { pilotCsv } from './csv.js';
import { createBackup, parseBackup } from './schema.js';
import { saveFile } from './download.js';

const FILTERS = {
  todas: () => true,
  reportar: (r) => r.accion === 'reportar',
  responder: (r) => r.accion === 'responder',
  pendientes: isPending,
};

const REASON_LABELS = { ofensivo: 'lenguaje ofensivo', discriminatorio: 'discriminación', spam: 'spam', vulgar: 'lenguaje vulgar' };
const VERDICT_TOASTS = { useful: 'Anotado: alerta útil.', false_alarm: 'Anotado: falsa alarma.', missed: 'Anotado: debió alertar.' };
const BACKUP_REMINDER_DAYS = 7;

const PILOT_EMPTY_MESSAGES = {
  todas: 'Todavía no has agregado reseñas. Usa el formulario de arriba.',
};
const BLOCKED_EMPTY_MESSAGES = {
  todas: 'Cuando abras Toque desde el ícono, aquí aparecerán tus reseñas.',
};
const INSTALL_FIRST =
  'Instala Toque primero (Compartir → Añadir a pantalla de inicio) y abre la app desde el ícono antes de agregar reseñas.';

// Testing escape hatch: opening the page with ?navegador=1 allows entry in an iOS Safari tab for
// the rest of that tab's session. Not linked anywhere in the app; see CLAUDE.md.
function browserOverride() {
  try {
    if (new URLSearchParams(window.location.search).get('navegador') === '1') sessionStorage.setItem('toque:navegador', '1');
    return sessionStorage.getItem('toque:navegador') === '1';
  } catch {
    return false;
  }
}

// Decided once at startup: a Safari tab and the installed app are separate contexts on iOS.
const entryBlocked = isEntryBlocked({
  ios: isIOSDevice(navigator),
  standalone: isStandalone({
    displayModeStandalone: window.matchMedia?.('(display-mode: standalone)').matches ?? false,
    navigatorStandalone: navigator.standalone,
  }),
  override: browserOverride(),
});

runMigrations();
const pilotOnLoad = loadPilot();

const state = {
  settings: loadSettings(),
  demo: [], // example reviews from public/data/reviews.json
  pilot: pilotOnLoad.data.reviews, // reviews the owner typed in
  droppedOnLoad: pilotOnLoad.dropped,
  loading: true,
  error: null,
  filter: 'todas',
  waitingWorker: null,
  noteOpenFor: null, // id of the pilot review whose note editor is open
};

const isPilot = () => state.settings.mode === 'pilot';

const summaryContainer = document.querySelector('#resumen');
const listContainer = document.querySelector('#lista');
const filtersContainer = document.querySelector('#filtros');
const noticesContainer = document.querySelector('#avisos');
const toastContainer = document.querySelector('#toast');
const modeContainer = document.querySelector('#modo');
const statsContainer = document.querySelector('#estadisticas');
const lastBackupNode = document.querySelector('#ultima-copia');
const formPanel = document.querySelector('#panel-formulario');

const toast = (text, undo) => showToast(toastContainer, text, undo && { label: 'Deshacer', onClick: undo });

// ---- What to show ----

function demoWithStatus() {
  return state.demo.map((r) => {
    const record = getRecord(r.id);
    // The author edited the text after it was handled: it needs a second look.
    const editada = Boolean(record?.fingerprint && record.fingerprint !== r.fingerprint);
    return { ...r, estado: record && !editada ? record.estado : 'pendiente', editada };
  });
}

// Newest review first; reviews from the same day in the order they were typed in, newest first.
function sortedPilot() {
  return [...state.pilot].sort((a, b) => b.date.localeCompare(a.date) || b.addedAt.localeCompare(a.addedAt));
}

function currentList() {
  if (!isPilot()) return demoWithStatus();
  return sortedPilot().map((r) => ({ ...toCardModel(r), noteOpen: r.id === state.noteOpenFor, editable: !entryBlocked }));
}

/** Text of the backup reminder, or null when no reminder is due. */
function backupReminder() {
  if (state.pilot.length === 0) return null;
  const last = state.settings.lastBackupAt;
  if (last) {
    const days = (Date.now() - Date.parse(last)) / 86400_000;
    return days > BACKUP_REMINDER_DAYS ? 'Hace más de una semana que no descargas una copia de tus datos.' : null;
  }
  // Never backed up: remind once the first reviews are a day old, not right after the first one.
  const oldest = Math.min(...state.pilot.map((r) => Date.parse(r.addedAt)));
  return Date.now() - oldest > 86400_000 ? 'Todavía no has descargado una copia de tus datos.' : null;
}

function storageNotice() {
  const { persistent, error } = storageHealth();
  if (persistent) return null;
  const backup = isPilot() && state.pilot.length > 0 ? { label: 'Descargar copia', onClick: exportBackup } : undefined;
  if (error === 'newer') {
    return { type: 'error', text: 'Estos datos los guardó una versión más nueva de Toque. Actualiza la app: mientras tanto, los cambios no se guardan.' };
  }
  if (error === 'quota') {
    return { type: 'error', text: 'El teléfono no tiene espacio para guardar. Tus últimos cambios se perderán al cerrar: descarga una copia ahora.', action: backup };
  }
  return { type: 'warn', text: 'Este navegador no permite guardar datos: lo que hagas se perderá al cerrar la página.', action: backup };
}

function buildNotices() {
  const notices = [];
  if (state.waitingWorker) {
    notices.push({ type: 'info', text: 'Hay una nueva versión de Toque.', action: { label: 'Actualizar', onClick: applyUpdate } });
  }
  const storage = storageNotice();
  if (storage) notices.push(storage);

  if (isPilot()) {
    if (entryBlocked) notices.push({ type: 'instalar', text: INSTALL_FIRST });
    if (state.droppedOnLoad > 0) {
      notices.push({ type: 'warn', text: `${state.droppedOnLoad} reseña(s) guardada(s) estaban dañadas y no se pudieron leer.` });
    }
    const reminder = backupReminder();
    // Skip it when the storage notice already offers a backup.
    if (reminder && !storage?.action) {
      notices.push({ type: 'info', text: reminder, action: { label: 'Descargar copia', onClick: exportBackup } });
    }
    return notices;
  }

  notices.push({ type: 'info', text: 'Modo demo: reseñas de ejemplo. Tus datos del piloto no se tocan.' });
  if (state.error) {
    const text = navigator.onLine
      ? 'No pudimos cargar las reseñas de ejemplo.'
      : 'Sin conexión, y todavía no hay una copia guardada de las reseñas de ejemplo.';
    notices.push({ type: 'error', text, action: { label: 'Reintentar', onClick: loadDemo } });
  } else if (!navigator.onLine) {
    notices.push({ type: 'warn', text: 'Sin conexión: estás viendo la última copia guardada.' });
  }
  return notices;
}

function render() {
  const list = currentList();
  const loading = !isPilot() && state.loading;
  const ready = !loading && list.length > 0;
  const counts = Object.fromEntries(Object.entries(FILTERS).map(([key, fn]) => [key, list.filter(fn).length]));

  document.querySelectorAll('[data-solo-modo]').forEach((node) => {
    node.hidden = node.dataset.soloModo !== state.settings.mode;
  });
  if (entryBlocked) formPanel.hidden = true;
  modeContainer.querySelectorAll('[data-modo]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.modo === state.settings.mode));
  });

  renderNotices(noticesContainer, buildNotices());
  renderSummary(summaryContainer, list, ready);
  renderFilters(filtersContainer, ready ? counts : {}, state.filter);
  renderPilotStats(statsContainer, feedbackStats(state.pilot));
  renderLastBackup(lastBackupNode, state.settings.lastBackupAt, backupReminder() !== null);

  if (list.length === 0 && loading) renderMessage(listContainer, 'Cargando reseñas…');
  else if (list.length === 0 && state.error && !isPilot()) renderMessage(listContainer, 'No se pudieron cargar las reseñas.');
  else renderList(listContainer, list.filter(FILTERS[state.filter]), state.filter, cardHandlers, emptyMessages());
}

function emptyMessages() {
  if (!isPilot()) return {};
  return entryBlocked ? BLOCKED_EMPTY_MESSAGES : PILOT_EMPTY_MESSAGES;
}

// ---- Pilot data changes ----

let askedForPersistence = false;

/** Every change to pilot data goes through here: save, then redraw. */
function commitPilot(reviews) {
  state.pilot = reviews;
  savePilot({ reviews });
  if (!askedForPersistence && reviews.length > 0) {
    askedForPersistence = true;
    requestPersistentStorage();
  }
  render();
}

const findPilot = (id) => state.pilot.find((r) => r.id === id);
const replacePilot = (updated) => state.pilot.map((r) => (r.id === updated.id ? updated : r));

/** Applies fn to one pilot review and offers to undo it. */
function changePilotReview(id, fn, message) {
  const previous = state.pilot;
  const review = findPilot(id);
  if (!review) return;
  commitPilot(replacePilot(fn(review)));
  toast(message, () => commitPilot(previous));
}

function savedMessage(review) {
  if (review.flagged) return `Guardada. Toque la marcó: ${review.reasons.map((r) => REASON_LABELS[r] ?? r).join(', ')}.`;
  if (review.action === 'responder') return 'Guardada. Conviene responderla.';
  return 'Guardada. Sin alertas.';
}

const form = initReviewForm(document.querySelector('#form-resena'), {
  onSubmit(input, editingId) {
    if (entryBlocked) return; // the form is hidden, but never save from an iOS tab
    const result = validateReviewInput(input);
    if (!result.ok) {
      form.showErrors(result.errors);
      return;
    }
    const previous = state.pilot;
    const existing = editingId && findPilot(editingId);
    if (existing) {
      const updated = updatePilotReview(existing, result.values);
      commitPilot(replacePilot(updated));
      toast(updated.action === existing.action ? 'Cambios guardados.' : `Cambios guardados. ${savedMessage(updated)}`, () => commitPilot(previous));
    } else {
      const review = createPilotReview(result.values);
      commitPilot([...state.pilot, review]);
      toast(savedMessage(review), () => commitPilot(previous));
    }
    form.reset();
    form.focusFirstField();
  },
  onCancel() {},
});

const cardHandlers = {
  onAction(review, estado) {
    const message = estado === 'pendiente' ? 'La reseña volvió a pendientes.' : `Marcada: ${STATUS_LABELS[estado]}.`;
    if (review.pilot) {
      changePilotReview(review.id, (r) => setPilotStatus(r, estado), message);
      return;
    }
    const previous = getRecord(review.id);
    setRecord(review.id, estado === 'pendiente' ? null : { estado, fingerprint: review.fingerprint, fecha: new Date().toISOString() });
    render();
    toast(message, () => {
      setRecord(review.id, previous);
      render();
    });
  },
  onFeedback(review, verdict) {
    // Right after choosing, open the optional note.
    state.noteOpenFor = verdict ? review.id : null;
    changePilotReview(review.id, (r) => setPilotFeedback(r, verdict), verdict ? VERDICT_TOASTS[verdict] : 'Opinión quitada.');
  },
  onOpenNote(review) {
    state.noteOpenFor = review.id;
    render();
  },
  onFeedbackNote(review, note) {
    state.noteOpenFor = null;
    if (note === null) render(); // "Ahora no"
    else changePilotReview(review.id, (r) => setPilotFeedbackNote(r, note), 'Nota guardada.');
  },
  onEdit(review) {
    if (entryBlocked) return;
    form.fill(findPilot(review.id));
  },
  onDelete(review) {
    const previous = state.pilot;
    if (form.getEditingId() === review.id) form.reset();
    commitPilot(state.pilot.filter((r) => r.id !== review.id));
    toast('Reseña borrada.', () => commitPilot(previous));
  },
};

// ---- Export, backup, delete ----

function exportCsv(includeText) {
  if (state.pilot.length === 0) {
    toast('Todavía no hay reseñas del piloto para exportar.');
    return;
  }
  saveFile(`toque-piloto-${localDay()}.csv`, pilotCsv(sortedPilot(), { includeText }), 'text/csv;charset=utf-8');
}

async function exportBackup() {
  if (state.pilot.length === 0) {
    toast('Todavía no hay reseñas del piloto para guardar.');
    return;
  }
  const content = JSON.stringify(createBackup({ reviews: sortedPilot() }), null, 2);
  const saved = await saveFile(`toque-copia-${localDay()}.json`, content, 'application/json');
  if (!saved) return;
  state.settings = { ...state.settings, lastBackupAt: new Date().toISOString() };
  saveSettings(state.settings);
  render();
}

async function importBackup(file) {
  const result = parseBackup(await file.text());
  if (!result.ok) {
    toast(result.error);
    return;
  }
  const incoming = result.data.reviews.length;
  if (state.pilot.length > 0) {
    const ok = window.confirm(
      `Esto reemplaza las ${state.pilot.length} reseñas del piloto de este dispositivo por las ${incoming} de la copia. ¿Continuar?`
    );
    if (!ok) return;
  }
  const previous = state.pilot;
  if (form.getEditingId()) form.reset();
  commitPilot(result.data.reviews);
  const skipped = result.dropped > 0 ? ` (${result.dropped} no se pudieron leer)` : '';
  toast(`Copia restaurada: ${incoming} reseñas${skipped}.`, () => commitPilot(previous));
}

function clearAll() {
  const ok = window.confirm(
    '¿Borrar todos los datos de Toque en este dispositivo?\n\nSe borran las reseñas del piloto, tus opiniones y lo marcado en el modo demo. Si no tienes una copia, no se podrán recuperar.'
  );
  if (!ok) return;
  const snapshot = snapshotAll();
  const mode = state.settings.mode;
  clearAllData();
  form.reset();
  state.pilot = [];
  state.droppedOnLoad = 0;
  state.noteOpenFor = null;
  state.settings = { ...loadSettings(), mode };
  render();
  toast('Se borraron todos los datos.', () => {
    restoreSnapshot(snapshot);
    state.pilot = loadPilot().data.reviews;
    state.settings = loadSettings();
    render();
  });
}

initDataPanel(document.querySelector('#panel-datos'), {
  onExportCsv: exportCsv,
  onExportBackup: exportBackup,
  onImportBackup: importBackup,
  onClearAll: clearAll,
});

// ---- Demo data ----

async function loadDemo() {
  state.loading = true;
  state.error = null;
  render();
  try {
    state.demo = await loadReviews();
  } catch (error) {
    console.error('No se pudieron cargar las reseñas de ejemplo:', error);
    state.error = error;
  } finally {
    state.loading = false;
    render();
  }
}

// ---- Events ----

modeContainer.addEventListener('click', (e) => {
  const button = e.target.closest('[data-modo]');
  if (!button || button.dataset.modo === state.settings.mode) return;
  form.reset();
  state.noteOpenFor = null;
  state.settings = { ...state.settings, mode: button.dataset.modo };
  saveSettings(state.settings);
  render();
});

filtersContainer.addEventListener('click', (e) => {
  const button = e.target.closest('[data-filtro]');
  if (!button || !(button.dataset.filtro in FILTERS)) return;
  state.filter = button.dataset.filtro;
  render();
});

window.addEventListener('online', () => (state.error ? loadDemo() : render()));
window.addEventListener('offline', render);
// Another open tab changed something.
window.addEventListener('storage', (e) => {
  if (e.key === KEYS.pilot || e.key === null) {
    state.pilot = loadPilot().data.reviews;
    const editing = form.getEditingId();
    if (editing && !findPilot(editing)) form.reset();
  }
  if (e.key === KEYS.settings || e.key === null) state.settings = loadSettings();
  render();
});

render();
loadDemo();

// ---- Service worker ----

let reloadingForUpdate = false;

function applyUpdate() {
  reloadingForUpdate = true;
  state.waitingWorker?.postMessage({ type: 'SKIP_WAITING' });
}

async function registerServiceWorker() {
  try {
    const registration = await navigator.serviceWorker.register('/sw.js');
    const offerUpdate = (worker) => {
      state.waitingWorker = worker;
      render();
    };

    // Only offer an update when a previous version is already in control (not on the first install).
    if (registration.waiting && navigator.serviceWorker.controller) offerUpdate(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(worker);
      });
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloadingForUpdate) window.location.reload();
    });
  } catch (error) {
    console.error('No se pudo registrar el service worker:', error);
  }
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  registerServiceWorker();
}
