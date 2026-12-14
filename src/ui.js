import { averageRating, isPending } from './reviews.js';

const LABELS = {
  ofensivo: 'Lenguaje ofensivo',
  discriminatorio: 'Discriminación',
  spam: 'Spam / links',
  vulgar: 'Lenguaje vulgar',
};

export const STATUS_LABELS = {
  revisada: 'No requería acción',
  reportada: 'Reportada a Google',
  respondida: 'Respondida',
};

const ACTIONS = {
  reportar: [
    { estado: 'revisada', label: 'No requiere acción' },
    { estado: 'reportada', label: 'Ya la reporté a Google', primary: true },
  ],
  responder: [
    { estado: 'revisada', label: 'No requiere acción' },
    { estado: 'respondida', label: 'Ya la respondí', primary: true },
  ],
};

const VERDICT_LABELS = {
  useful: 'Tu opinión: alerta útil',
  false_alarm: 'Tu opinión: falsa alarma',
  missed: 'Tu opinión: debió alertar',
};

const MAX_NOTE_LENGTH = 500;

const EMPTY_MESSAGES = {
  todas: 'Todavía no hay reseñas.',
  reportar: 'Ninguna reseña necesita ser reportada.',
  responder: 'No hay reseñas con calificación baja por responder.',
  pendientes: '¡Todo al día! No tienes reseñas pendientes.',
};

const dateFormat = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function button(className, label, onClick) {
  const node = el('button', className, label);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function stars(rating) {
  if (rating === null) return el('span', 'estrellas sin', 'Sin calificación');
  const n = Math.round(rating);
  const node = el('span', 'estrellas', '★'.repeat(n) + '☆'.repeat(5 - n));
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', `${rating} de 5 estrellas`);
  return node;
}

function formatDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date);
}

// Inline editor for the optional note that goes with the owner's feedback.
function createNoteEditor(review, handlers) {
  const form = el('form', 'nota-form');
  const id = `nota-${review.id}`;
  const label = el('label', 'ayuda', 'Nota (opcional): ¿por qué? Ej.: "era un chiste entre clientes".');
  label.htmlFor = id;
  const input = el('textarea', 'campo');
  input.id = id;
  input.rows = 2;
  input.maxLength = MAX_NOTE_LENGTH;
  input.value = review.feedbackNote ?? '';
  const save = el('button', 'btn principal', 'Guardar nota');
  save.type = 'submit';
  const buttons = el('div', 'nota-botones');
  buttons.append(save, button('btn enlace', 'Ahora no', () => handlers.onFeedbackNote(review, null)));
  form.append(label, input, buttons);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    handlers.onFeedbackNote(review, input.value);
  });
  // Wait until the card is in the page before focusing.
  requestAnimationFrame(() => input.focus({ preventScroll: true }));
  return form;
}

// Pilot only: "was this alert right?" for flagged reviews, "should it have been flagged?" for the rest.
function createFeedback(review, handlers) {
  const box = el('div', 'feedback');

  if (review.feedback) {
    const row = el('div', 'feedback-fila');
    row.append(el('span', `chip opinion ${review.feedback}`, VERDICT_LABELS[review.feedback]));
    row.append(button('btn enlace', review.flagged ? 'Cambiar' : 'Quitar', () => handlers.onFeedback(review, null)));
    if (!review.noteOpen) {
      row.append(button('btn enlace', review.feedbackNote ? 'Editar nota' : 'Agregar nota', () => handlers.onOpenNote(review)));
    }
    box.append(row);
    if (review.feedbackNote && !review.noteOpen) box.append(el('p', 'nota', review.feedbackNote));
    if (review.noteOpen) box.append(createNoteEditor(review, handlers));
    return box;
  }

  if (review.flagged) {
    box.append(el('span', 'feedback-pregunta', '¿Esta alerta fue útil?'));
    const row = el('div', 'feedback-fila');
    row.append(
      button('btn', 'Útil', () => handlers.onFeedback(review, 'useful')),
      button('btn', 'Falsa alarma', () => handlers.onFeedback(review, 'false_alarm'))
    );
    box.append(row);
  } else {
    const missed = button('btn enlace', 'Debió alertar', () => handlers.onFeedback(review, 'missed'));
    missed.title = 'Toque no la marcó, pero es ofensiva, discriminatoria o spam';
    box.append(missed);
  }
  return box;
}

function createCard(review, handlers) {
  const classes = { reportar: 'tarjeta alertada', responder: 'tarjeta por-responder' };
  const card = el('article', classes[review.accion] ?? 'tarjeta');

  const header = el('div', 'tarjeta-cabecera');
  header.append(el('strong', 'autor', review.author), stars(review.rating));

  const footer = el('div', 'tarjeta-pie');
  const date = el('time', 'fecha', formatDate(review.date));
  date.dateTime = review.date;
  footer.append(date);
  review.motivos.forEach((m) => footer.append(el('span', 'chip', LABELS[m] ?? m)));
  if (review.accion === 'responder') footer.append(el('span', 'chip responder', 'Conviene responder'));
  if (review.accion === 'reportar' && !review.flagged && review.feedback === 'missed') {
    footer.append(el('span', 'chip', 'Marcada por ti'));
  }
  if (review.accion && review.editada) footer.append(el('span', 'chip editada', 'Editada después de tu revisión'));
  if (review.estado !== 'pendiente') {
    footer.append(el('span', 'chip estado', STATUS_LABELS[review.estado] ?? review.estado));
  }

  card.append(header);
  if (review.text) card.append(el('p', 'texto', review.text));
  else card.append(el('p', 'texto sin-texto', 'Sin texto, solo calificación.'));
  card.append(footer);

  if (review.pilot) card.append(createFeedback(review, handlers));

  if (isPending(review)) {
    const actions = el('div', 'acciones');
    ACTIONS[review.accion].forEach(({ estado, label, primary }) => {
      actions.append(button(primary ? 'btn principal' : 'btn', label, () => handlers.onAction(review, estado)));
    });
    card.append(actions);
  } else if (review.estado !== 'pendiente') {
    const actions = el('div', 'acciones');
    actions.append(button('btn enlace', 'Volver a pendiente', () => handlers.onAction(review, 'pendiente')));
    card.append(actions);
  }

  if (review.pilot) {
    const tools = el('div', 'herramientas');
    // No "Editar" while entry is blocked (iOS outside the installed app): the form is hidden.
    if (review.editable !== false) tools.append(button('btn enlace', 'Editar', () => handlers.onEdit(review)));
    tools.append(button('btn enlace', 'Borrar', () => handlers.onDelete(review)));
    card.append(tools);
  }

  return card;
}

export function renderSummary(container, reviews, ready) {
  const pending = reviews.filter(isPending);
  const average = averageRating(reviews);
  const count = (accion) => (ready ? pending.filter((r) => r.accion === accion).length : '–');

  const stats = [
    { num: ready && average !== null ? average.toFixed(1) : '–', label: 'Promedio', className: '' },
    { num: count('reportar'), label: 'Por reportar', className: 'rosa' },
    { num: count('responder'), label: 'Por responder', className: 'crema' },
  ];

  container.replaceChildren(
    ...stats.map((s) => {
      const stat = el('div', 'stat');
      stat.append(el('div', `stat-num ${s.className}`, s.num), el('div', 'stat-label', s.label));
      return stat;
    })
  );
}

export function renderFilters(container, counts, active) {
  container.querySelectorAll('[data-filtro]').forEach((b) => {
    const isActive = b.dataset.filtro === active;
    b.classList.toggle('activo', isActive);
    b.setAttribute('aria-pressed', String(isActive));
    const count = b.querySelector('.cuenta');
    if (count) count.textContent = counts[b.dataset.filtro] ?? '';
  });
}

export function renderMessage(container, text) {
  container.replaceChildren(el('p', 'vacio', text));
}

/**
 * @param handlers { onAction, onFeedback, onFeedbackNote, onOpenNote, onEdit, onDelete }
 *   Only onAction is used by demo reviews; the rest only appear on pilot reviews.
 * @param emptyMessages optional overrides for EMPTY_MESSAGES
 */
export function renderList(container, reviews, filter, handlers, emptyMessages = {}) {
  if (reviews.length === 0) {
    const messages = { ...EMPTY_MESSAGES, ...emptyMessages };
    renderMessage(container, messages[filter] ?? messages.todas);
    return;
  }
  container.replaceChildren(...reviews.map((r) => createCard(r, handlers)));
}

/** @param {{ type: 'error' | 'warn' | 'info' | 'instalar', text: string, action?: { label: string, onClick: () => void } }[]} notices */
export function renderNotices(container, notices) {
  container.replaceChildren(
    ...notices.map(({ type, text, action }) => {
      const notice = el('div', `aviso ${type}`);
      notice.append(el('span', null, text));
      if (action) notice.append(button('btn', action.label, action.onClick));
      return notice;
    })
  );
}

let toastTimer;

export function showToast(container, text, action) {
  const hide = () => {
    clearTimeout(toastTimer);
    container.classList.remove('visible');
    container.replaceChildren();
  };

  clearTimeout(toastTimer);
  container.replaceChildren(el('span', null, text));
  if (action) {
    container.append(
      button('toast-accion', action.label, () => {
        hide();
        action.onClick();
      })
    );
  }
  container.classList.add('visible');
  toastTimer = setTimeout(hide, 6000);
}
