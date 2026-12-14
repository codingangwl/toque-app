// DOM code for the pilot: the review form and the "Tus datos" panel. It only reads and writes
// the page; deciding what to do with the data is main.js's job (it passes in the callbacks).
import { el } from './ui.js';
import { localDay, formatDuration, lastBackupText } from './pilot.js';

const FIELDS = ['author', 'rating', 'text', 'date'];

/**
 * Wires up the review form. Returns a small controller object: main.js calls fill() to edit a
 * review and reset() after saving. The closure keeps `editingId` private to this form.
 * @param {HTMLFormElement} form
 * @param {{ onSubmit: (input: object, editingId: string | null) => void, onCancel: () => void }} callbacks
 */
export function initReviewForm(form, { onSubmit, onCancel }) {
  const panel = form.closest('details');
  const title = panel.querySelector('summary');
  const submitButton = form.querySelector('[type="submit"]');
  const cancelButton = form.querySelector('[data-cancelar]');
  const dateInput = form.elements.date;
  let editingId = null;

  function clearErrors() {
    for (const name of FIELDS) {
      form.querySelector(`[data-error-for="${name}"]`).textContent = '';
      form.querySelectorAll(`[name="${name}"]`).forEach((input) => input.removeAttribute('aria-invalid'));
    }
  }

  function setEditing(id) {
    editingId = id;
    title.textContent = id ? 'Editar reseña' : 'Agregar reseña';
    submitButton.textContent = id ? 'Guardar cambios' : 'Guardar reseña';
    cancelButton.hidden = !id;
    panel.classList.toggle('editando', Boolean(id));
  }

  function reset() {
    form.reset();
    clearErrors();
    setEditing(null);
    // Recomputed every time: the app may stay open past midnight.
    dateInput.value = localDay();
    dateInput.max = localDay();
  }

  function fill(review) {
    reset();
    setEditing(review.id);
    form.elements.author.value = review.author;
    form.elements.text.value = review.text;
    dateInput.value = review.date;
    form.querySelector(`[name="rating"][value="${review.rating}"]`).checked = true;
    panel.open = true;
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function showErrors(errors) {
    clearErrors();
    for (const [name, message] of Object.entries(errors)) {
      form.querySelector(`[data-error-for="${name}"]`).textContent = message;
      form.querySelectorAll(`[name="${name}"]`).forEach((input) => input.setAttribute('aria-invalid', 'true'));
    }
    form.querySelector('[aria-invalid="true"]')?.focus();
  }

  // Fast entry: after saving, the cursor goes back to the first field for the next review.
  function focusFirstField() {
    form.elements.author.focus({ preventScroll: true });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    onSubmit(Object.fromEntries(FIELDS.map((name) => [name, data.get(name) ?? ''])), editingId);
  });
  cancelButton.addEventListener('click', () => {
    reset();
    onCancel();
  });

  reset();
  return { fill, reset, showErrors, focusFirstField, getEditingId: () => editingId };
}

/**
 * Wires up the buttons of the "Tus datos" panel.
 * @param {HTMLElement} panel
 * @param {{ onExportCsv: (includeText: boolean) => void, onExportBackup: () => void,
 *           onImportBackup: (file: File) => void, onClearAll: () => void }} callbacks
 */
export function initDataPanel(panel, callbacks) {
  const includeText = panel.querySelector('#incluir-texto');
  const fileInput = panel.querySelector('#archivo-copia');

  panel.querySelector('#btn-exportar-csv').addEventListener('click', () => callbacks.onExportCsv(includeText.checked));
  panel.querySelector('#btn-copia').addEventListener('click', callbacks.onExportBackup);
  panel.querySelector('#btn-restaurar').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const [file] = fileInput.files;
    fileInput.value = ''; // so choosing the same file again still fires "change"
    if (file) callbacks.onImportBackup(file);
  });
  panel.querySelector('#btn-borrar-todo').addEventListener('click', callbacks.onClearAll);
}

const percent = (ratio) => (ratio === null ? '–' : `${Math.round(ratio * 100)} %`);
const dateTimeFormat = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

/** "Última copia: ..." / "Sin copias todavía" in the title of the data panel (visible even when closed). */
export function renderLastBackup(node, lastBackupAt, overdue) {
  node.textContent = lastBackupText(lastBackupAt, (date) => dateTimeFormat.format(date));
  node.classList.toggle('vieja', overdue);
}

/** The pilot's numbers, as a quick check during the pilot. The CSV is the source for the real analysis. */
export function renderPilotStats(container, stats) {
  const items = [
    ['Reseñas', stats.total],
    ['Alertas', stats.flagged],
    ['Precisión', percent(stats.precision), 'Útiles ÷ (útiles + falsas alarmas)'],
    ['Alertas perdidas', percent(stats.missedRate), 'Debió alertar ÷ (útiles + debió alertar)'],
    ['Tiempo de respuesta', formatDuration(stats.medianResponseMs), 'Mediana entre agregar la reseña y marcarla'],
    ['Sin opinión', stats.awaitingFeedback, 'Alertas que todavía no calificaste como útil o falsa alarma'],
  ];
  const grid = el('dl', 'datos-grid');
  for (const [label, value, hint] of items) {
    const item = el('div', 'dato');
    if (hint) item.title = hint;
    item.append(el('dt', null, label), el('dd', null, String(value)));
    grid.append(item);
  }
  container.replaceChildren(grid);
}
