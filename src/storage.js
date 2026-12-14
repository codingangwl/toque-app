// Everything Toque keeps on the device goes through this file. Three keys, never mixed:
//   toque:demo   statuses of the example reviews in public/data/reviews.json
//   toque:pilot  reviews the owner typed in during the pilot (the real data)
//   toque:settings  which of the two the app is showing
// The shapes and the migrations live in schema.js; this file only reads and writes.
import {
  SCHEMA_VERSION, readEnvelope, migrateLegacyStatuses, normalizeDemoStatuses, normalizePilotData,
  normalizeSettings, emptyDemoStatuses, HANDLED_STATUSES,
} from './schema.js';

export const KEYS = {
  legacyStatuses: 'review-alert:estados', // schema v1, migrated into KEYS.demo
  demo: 'toque:demo',
  pilot: 'toque:pilot',
  settings: 'toque:settings',
};

// In-memory copies used when a key can't be written (storage blocked, full, or owned by a newer version).
const memory = new Map();
// Keys written by a newer version of Toque: we read them but never overwrite them.
const readOnly = new Set();
let lastError = null; // null | 'quota' | 'unavailable' | 'newer'

function isQuotaError(error) {
  // Safari, Chrome and Firefox each report a full storage differently.
  return error?.name === 'QuotaExceededError' || error?.name === 'NS_ERROR_DOM_QUOTA_REACHED' || error?.code === 22;
}

function readRaw(key) {
  if (memory.has(key)) return memory.get(key);
  try {
    const text = localStorage.getItem(key);
    if (text === null) return null;
    try {
      return JSON.parse(text);
    } catch {
      // Corrupted value: keep a copy aside instead of silently losing it, then start over.
      try { localStorage.setItem(`${key}:corrupt`, text); } catch { /* nothing else to do */ }
      return null;
    }
  } catch {
    lastError = 'unavailable'; // private mode or site data disabled
    return null;
  }
}

/** @returns {{ ok: true } | { ok: false, reason: 'quota' | 'unavailable' | 'newer' }} */
function writeRaw(key, value) {
  if (readOnly.has(key)) {
    memory.set(key, value);
    return { ok: false, reason: 'newer' };
  }
  try {
    localStorage.setItem(key, JSON.stringify(value));
    memory.delete(key); // storage works again: drop the in-memory copy
    if (memory.size === 0) lastError = null;
    return { ok: true };
  } catch (error) {
    memory.set(key, value);
    lastError = isQuotaError(error) ? 'quota' : 'unavailable';
    return { ok: false, reason: lastError };
  }
}

function removeRaw(key) {
  memory.delete(key);
  readOnly.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // storage unavailable: there was nothing persisted to remove
  }
}

// Reads a versioned key and remembers if a newer app version wrote it.
function readVersioned(key) {
  const raw = readRaw(key);
  if (raw !== null && readEnvelope(raw).status === 'newer') {
    readOnly.add(key);
    lastError = 'newer';
  }
  return raw;
}

/** Runs once at startup: upgrades data saved by older versions of Toque. */
export function runMigrations() {
  const legacy = readRaw(KEYS.legacyStatuses);
  if (legacy === null) return;
  // Only migrate if the new key doesn't exist yet, and only delete the old key after a successful write.
  if (readRaw(KEYS.demo) === null && !writeRaw(KEYS.demo, migrateLegacyStatuses(legacy)).ok) return;
  removeRaw(KEYS.legacyStatuses);
}

/** persistent: false when changes only live in memory and will be lost on reload. */
export const storageHealth = () => ({ persistent: memory.size === 0, error: lastError });

// ---- Demo statuses (same API as before the pilot) ----

/** @returns {{ estado: string, fingerprint?: string, fecha?: string } | null} */
export function getRecord(id) {
  const record = normalizeDemoStatuses(readVersioned(KEYS.demo)).statuses[id];
  return record && HANDLED_STATUSES.includes(record.estado) ? record : null;
}

/** Pass null to send the review back to "pendiente". */
export function setRecord(id, record) {
  const raw = readVersioned(KEYS.demo);
  const all = raw ? normalizeDemoStatuses(raw) : emptyDemoStatuses();
  if (record) all.statuses[id] = record;
  else delete all.statuses[id];
  return writeRaw(KEYS.demo, all);
}

// ---- Pilot data ----

/** @returns {{ data: { schemaVersion: number, reviews: object[] }, dropped: number }} */
export function loadPilot() {
  const raw = readVersioned(KEYS.pilot);
  const result = normalizePilotData(raw);
  // Some reviews couldn't be read: keep the original aside before the next save drops them.
  if (result.dropped > 0 && readRaw(`${KEYS.pilot}:corrupt`) === null) writeRaw(`${KEYS.pilot}:corrupt`, raw);
  return result;
}

export function savePilot(data) {
  return writeRaw(KEYS.pilot, { ...data, schemaVersion: SCHEMA_VERSION });
}

// ---- Settings ----

export const loadSettings = () => normalizeSettings(readVersioned(KEYS.settings));
export const saveSettings = (settings) => writeRaw(KEYS.settings, { ...settings, schemaVersion: SCHEMA_VERSION });

/** Raw copy of every key, so "Borrar todos los datos" can be undone for a few seconds. */
export function snapshotAll() {
  return Object.fromEntries(Object.values(KEYS).map((key) => [key, readRaw(key)]));
}

export function restoreSnapshot(snapshot) {
  for (const [key, value] of Object.entries(snapshot)) {
    if (value !== null) writeRaw(key, value);
  }
}

/** "Borrar todos los datos": every key Toque owns, on this device. */
export function clearAllData() {
  for (const key of Object.values(KEYS)) {
    removeRaw(key);
    removeRaw(`${key}:corrupt`);
  }
  lastError = null;
}

/**
 * Asks the browser not to evict our data when the device runs low on space.
 * Browsers decide on their own (installed apps are usually granted it); it never shows a prompt in Chrome.
 */
export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    // not supported: nothing to do
  }
}
