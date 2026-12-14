// Pure functions that describe what Toque stores and how old data is upgraded.
// No localStorage here, so everything can be tested with plain Node (see schema.test.js).

// Bump this when the shape of stored data changes, and add a step to the migrations below.
// Version 1 is the original unversioned key ('review-alert:estados').
export const SCHEMA_VERSION = 2;

export const STATUSES = ['pendiente', 'revisada', 'reportada', 'respondida'];
export const HANDLED_STATUSES = ['revisada', 'reportada', 'respondida'];
export const VERDICTS = ['useful', 'false_alarm', 'missed'];
export const MODES = ['pilot', 'demo'];

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isIsoDate = (value) => typeof value === 'string' && !Number.isNaN(Date.parse(value));
const isDay = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

/**
 * Reads a stored value: { schemaVersion, ...payload }.
 * status 'newer' means it was written by a newer version of Toque: the caller must not overwrite it.
 * @returns {{ status: 'ok' | 'newer' | 'invalid', value: object | null }}
 */
export function readEnvelope(value) {
  if (!isObject(value) || !Number.isInteger(value.schemaVersion)) return { status: 'invalid', value: null };
  if (value.schemaVersion > SCHEMA_VERSION) return { status: 'newer', value };
  return { status: 'ok', value };
}

// ---- Demo statuses ----

export const emptyDemoStatuses = () => ({ schemaVersion: SCHEMA_VERSION, statuses: {} });

function cleanDemoRecord(value) {
  // The oldest version stored just the status string: "reportada".
  const record = typeof value === 'string' ? { estado: value } : value;
  if (!isObject(record) || !HANDLED_STATUSES.includes(record.estado)) return null;
  const clean = { estado: record.estado };
  if (typeof record.fingerprint === 'string') clean.fingerprint = record.fingerprint;
  if (isIsoDate(record.fecha)) clean.fecha = record.fecha;
  return clean;
}

/** v1 -> v2: the old map { [reviewId]: status | record } becomes { schemaVersion, statuses }. */
export function migrateLegacyStatuses(legacy) {
  const result = emptyDemoStatuses();
  if (!isObject(legacy)) return result;
  for (const [id, value] of Object.entries(legacy)) {
    const record = cleanDemoRecord(value);
    if (record) result.statuses[id] = record;
  }
  return result;
}

export function normalizeDemoStatuses(value) {
  const { status, value: envelope } = readEnvelope(value);
  if (status !== 'ok') return emptyDemoStatuses();
  return migrateLegacyStatuses(envelope.statuses);
}

// ---- Settings ----

// lastBackupAt: when the owner last downloaded a JSON backup, to remind them weekly.
export const defaultSettings = () => ({ schemaVersion: SCHEMA_VERSION, mode: 'pilot', lastBackupAt: null });

export function normalizeSettings(value) {
  const { status, value: envelope } = readEnvelope(value);
  if (status !== 'ok') return defaultSettings();
  return {
    schemaVersion: SCHEMA_VERSION,
    mode: MODES.includes(envelope.mode) ? envelope.mode : 'pilot',
    lastBackupAt: isIsoDate(envelope.lastBackupAt) ? envelope.lastBackupAt : null,
  };
}

// ---- Pilot data ----

export const emptyPilotData = () => ({ schemaVersion: SCHEMA_VERSION, reviews: [] });

/**
 * Validates one stored pilot review and fills in defaults. Returns null if it can't be used.
 * Every field the app relies on is checked, because the data may come from an imported file.
 */
export function sanitizePilotReview(raw) {
  if (!isObject(raw) || typeof raw.id !== 'string' || !raw.id) return null;
  const rating = Number(raw.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  if (!isDay(raw.date) || !isIsoDate(raw.addedAt)) return null;

  const status = STATUSES.includes(raw.status) ? raw.status : 'pendiente';
  const feedback = VERDICTS.includes(raw.feedback) ? raw.feedback : null;
  return {
    id: raw.id,
    author: typeof raw.author === 'string' ? raw.author.slice(0, 60) : '',
    rating,
    text: typeof raw.text === 'string' ? raw.text : '',
    date: raw.date,
    flagged: raw.flagged === true,
    reasons: Array.isArray(raw.reasons) ? raw.reasons.filter((r) => typeof r === 'string') : [],
    action: ['reportar', 'responder'].includes(raw.action) ? raw.action : null,
    status,
    feedback,
    feedbackNote: feedback && typeof raw.feedbackNote === 'string' ? raw.feedbackNote : '',
    feedbackAt: feedback && isIsoDate(raw.feedbackAt) ? raw.feedbackAt : null,
    addedAt: raw.addedAt,
    updatedAt: isIsoDate(raw.updatedAt) ? raw.updatedAt : raw.addedAt,
    handledAt: status !== 'pendiente' && isIsoDate(raw.handledAt) ? raw.handledAt : null,
  };
}

/** @returns {{ data: object, dropped: number }} dropped = reviews that failed validation. */
export function normalizePilotData(value) {
  const { status, value: envelope } = readEnvelope(value);
  if (status !== 'ok' || !Array.isArray(envelope.reviews)) return { data: emptyPilotData(), dropped: 0 };

  const seen = new Set();
  const reviews = [];
  for (const raw of envelope.reviews) {
    const review = sanitizePilotReview(raw);
    if (review && !seen.has(review.id)) {
      seen.add(review.id);
      reviews.push(review);
    }
  }
  return { data: { schemaVersion: SCHEMA_VERSION, reviews }, dropped: envelope.reviews.length - reviews.length };
}

// ---- Backup file ----

export const BACKUP_KIND = 'toque-pilot-backup';

export function createBackup(pilotData, now = new Date()) {
  return {
    kind: BACKUP_KIND,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    reviews: pilotData.reviews,
  };
}

/**
 * Parses the text of a backup file chosen by the user.
 * @returns {{ ok: true, data: object, dropped: number } | { ok: false, error: string }}
 *   error is a Spanish message ready to show.
 */
export function parseBackup(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'El archivo no es una copia de Toque (no es JSON válido).' };
  }
  if (!isObject(parsed) || parsed.kind !== BACKUP_KIND) {
    return { ok: false, error: 'El archivo no es una copia de Toque.' };
  }
  const { status } = readEnvelope(parsed);
  if (status === 'newer') return { ok: false, error: 'La copia es de una versión más nueva de Toque. Actualiza la app.' };
  if (status !== 'ok' || !Array.isArray(parsed.reviews)) return { ok: false, error: 'La copia está incompleta.' };

  const { data, dropped } = normalizePilotData(parsed);
  return { ok: true, data, dropped };
}
