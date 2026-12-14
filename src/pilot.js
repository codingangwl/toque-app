// Pilot reviews: the ones the owner types in by hand. Every function here is pure: it receives
// a review (and the current time when it needs it) and returns a NEW review, never changing the
// one it got. That makes undo trivial (keep the old object) and lets pilot.test.js run in Node.
import { classifyReview } from './reviews.js';
import { HANDLED_STATUSES, VERDICTS } from './schema.js';

export const MAX_AUTHOR_LENGTH = 40;
export const MAX_TEXT_LENGTH = 4096; // Google's own limit for a review

/** "2026-12-13" in the device's time zone (toISOString would give the UTC day). */
export function localDay(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local id, unique on this device. Not shown to the owner; used in the CSV to join rows. */
export function newReviewId(now = new Date(), random = Math.random) {
  return `p-${now.getTime().toString(36)}-${Math.floor(random() * 36 ** 4).toString(36).padStart(4, '0')}`;
}

/**
 * Checks what the owner typed in the form.
 * @param {{ author?: string, rating?: string | number, text?: string, date?: string }} input
 * @returns {{ ok: true, values: { author: string, rating: number, text: string, date: string } }
 *         | { ok: false, errors: Record<string, string> }} errors are Spanish messages by field name.
 */
export function validateReviewInput(input, today = localDay()) {
  const errors = {};
  const author = String(input.author ?? '').trim().replace(/\s+/g, ' ');
  const text = String(input.text ?? '').trim();
  const date = String(input.date ?? '');
  const rating = Number(input.rating);

  if (author.length > MAX_AUTHOR_LENGTH) errors.author = `Máximo ${MAX_AUTHOR_LENGTH} caracteres. Usa solo el nombre.`;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = 'Elige de 1 a 5 estrellas.';
  if (text.length > MAX_TEXT_LENGTH) errors.text = `El texto es muy largo (máximo ${MAX_TEXT_LENGTH} caracteres).`;
  // ISO dates compare correctly as strings: "2026-12-01" < "2026-12-13".
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) errors.date = 'Escribe una fecha válida.';
  else if (date > today) errors.date = 'La fecha no puede ser futura.';

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, values: { author, rating, text, date } };
}

function analyze(text, rating) {
  const { flagged, motivos, accion } = classifyReview(text, rating);
  return { flagged, reasons: motivos, action: accion };
}

/** @param values output of validateReviewInput */
export function createPilotReview(values, now = new Date(), id = newReviewId(now)) {
  const at = now.toISOString();
  return {
    id,
    ...values,
    ...analyze(values.text, values.rating),
    status: 'pendiente',
    feedback: null,
    feedbackNote: '',
    feedbackAt: null,
    addedAt: at,
    updatedAt: at,
    handledAt: null,
  };
}

/**
 * Applies an edit and runs the detector again. If the edit moves the review to another queue
 * (for example, a typo fix makes it stop looking offensive), its status and feedback start over:
 * they were answers about an alert that no longer exists.
 */
export function updatePilotReview(review, values, now = new Date()) {
  const analysis = analyze(values.text, values.rating);
  const updated = { ...review, ...values, ...analysis, updatedAt: now.toISOString() };
  if (analysis.action !== review.action) {
    Object.assign(updated, { status: 'pendiente', handledAt: null, feedback: null, feedbackNote: '', feedbackAt: null });
  }
  return updated;
}

/** handledAt records when the owner acted, to measure response time. */
export function setPilotStatus(review, status, now = new Date()) {
  const handled = HANDLED_STATUSES.includes(status);
  return { ...review, status: handled ? status : 'pendiente', handledAt: handled ? now.toISOString() : null };
}

/** verdict: 'useful' | 'false_alarm' (flagged reviews), 'missed' (not flagged), or null to remove it. */
export function setPilotFeedback(review, verdict, note = '', now = new Date()) {
  if (!VERDICTS.includes(verdict)) return { ...review, feedback: null, feedbackNote: '', feedbackAt: null };
  return { ...review, feedback: verdict, feedbackNote: note.trim(), feedbackAt: now.toISOString() };
}

export const setPilotFeedbackNote = (review, note) => ({ ...review, feedbackNote: note.trim() });

/** "Debió alertar" puts the review in the report queue: the owner decided it, not the detector. */
export const effectiveAction = (review) => (review.feedback === 'missed' && !review.flagged ? 'reportar' : review.action);

/** Turns a stored pilot review into the shape ui.js already knows how to draw for demo reviews. */
export function toCardModel(review) {
  return {
    id: review.id,
    author: review.author || 'Anónimo',
    rating: review.rating,
    text: review.text,
    date: review.date,
    flagged: review.flagged,
    motivos: review.reasons,
    accion: effectiveAction(review),
    estado: review.status,
    editada: false,
    pilot: true,
    feedback: review.feedback,
    feedbackNote: review.feedbackNote,
  };
}

export function median(numbers) {
  if (numbers.length === 0) return null;
  const sorted = [...numbers].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * The pilot's numbers (same definitions as docs/PILOT.md):
 *   precision   = useful / (useful + falseAlarm)  -> of the alerts the owner judged, how many were right
 *   missedRate  = missed / (useful + missed)       -> of the real problems, how many Toque didn't flag
 *   medianResponseMs = median of handledAt - addedAt
 * A ratio is null when there's nothing to divide yet.
 */
export function feedbackStats(reviews) {
  const flagged = reviews.filter((r) => r.flagged);
  const useful = flagged.filter((r) => r.feedback === 'useful').length;
  const falseAlarm = flagged.filter((r) => r.feedback === 'false_alarm').length;
  const missed = reviews.filter((r) => !r.flagged && r.feedback === 'missed').length;
  const responseTimes = reviews
    .filter((r) => r.handledAt)
    .map((r) => Date.parse(r.handledAt) - Date.parse(r.addedAt))
    .filter((ms) => Number.isFinite(ms) && ms >= 0);

  return {
    total: reviews.length,
    flagged: flagged.length,
    useful,
    falseAlarm,
    missed,
    awaitingFeedback: flagged.filter((r) => !r.feedback).length,
    precision: useful + falseAlarm > 0 ? useful / (useful + falseAlarm) : null,
    missedRate: useful + missed > 0 ? missed / (useful + missed) : null,
    handled: responseTimes.length,
    medianResponseMs: median(responseTimes),
  };
}

/**
 * "Última copia: 13 dic, 9:30 p. m." or "Sin copias todavía".
 * @param {string | null} lastBackupAt ISO date from settings
 * @param {(date: Date) => string} formatDate injected so tests don't depend on the locale
 */
export function lastBackupText(lastBackupAt, formatDate) {
  const date = lastBackupAt ? new Date(lastBackupAt) : null;
  if (!date || Number.isNaN(date.getTime())) return 'Sin copias todavía';
  return `Última copia: ${formatDate(date)}`;
}

/** 90_000 -> "2 min", 7_200_000 -> "2 h", 3 days -> "3 días". */
export function formatDuration(ms) {
  if (ms === null || !Number.isFinite(ms)) return '–';
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.round(hours / 24)} días`;
}
