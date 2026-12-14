import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SCHEMA_VERSION, migrateLegacyStatuses, normalizeDemoStatuses, normalizePilotData, normalizeSettings,
  readEnvelope, parseBackup, createBackup, BACKUP_KIND,
} from './schema.js';

const validReview = {
  id: 'p-1',
  author: 'Ana',
  rating: 2,
  text: 'Texto de prueba',
  date: '2026-12-01',
  flagged: false,
  reasons: [],
  action: 'responder',
  status: 'pendiente',
  feedback: null,
  feedbackNote: '',
  feedbackAt: null,
  addedAt: '2026-12-01T15:00:00.000Z',
  updatedAt: '2026-12-01T15:00:00.000Z',
  handledAt: null,
};

test('migrates the v1 status map, including bare status strings', () => {
  const legacy = {
    1: 'reportada',
    2: { estado: 'respondida', fingerprint: 'abc', fecha: '2026-10-01T10:00:00.000Z' },
    3: 'pendiente', // never stored by v1, but must not survive as a handled status
    4: { estado: 'inventado' },
  };
  assert.deepEqual(migrateLegacyStatuses(legacy), {
    schemaVersion: SCHEMA_VERSION,
    statuses: {
      1: { estado: 'reportada' },
      2: { estado: 'respondida', fingerprint: 'abc', fecha: '2026-10-01T10:00:00.000Z' },
    },
  });
});

test('migration tolerates garbage', () => {
  for (const legacy of [null, 'texto', 42, []]) {
    assert.deepEqual(migrateLegacyStatuses(legacy), { schemaVersion: SCHEMA_VERSION, statuses: {} });
  }
});

test('readEnvelope flags data from a newer app version', () => {
  assert.equal(readEnvelope({ schemaVersion: SCHEMA_VERSION + 1 }).status, 'newer');
  assert.equal(readEnvelope({ schemaVersion: SCHEMA_VERSION }).status, 'ok');
  assert.equal(readEnvelope({ reviews: [] }).status, 'invalid');
  assert.equal(readEnvelope(null).status, 'invalid');
});

test('demo statuses round-trip', () => {
  const stored = { schemaVersion: SCHEMA_VERSION, statuses: { 7: { estado: 'revisada' } } };
  assert.deepEqual(normalizeDemoStatuses(stored), stored);
});

test('settings default to pilot mode and reject unknown modes', () => {
  assert.equal(normalizeSettings(null).mode, 'pilot');
  assert.equal(normalizeSettings({ schemaVersion: SCHEMA_VERSION, mode: 'demo' }).mode, 'demo');
  assert.equal(normalizeSettings({ schemaVersion: SCHEMA_VERSION, mode: 'otro' }).mode, 'pilot');
  assert.equal(normalizeSettings({ schemaVersion: SCHEMA_VERSION, lastBackupAt: 'ayer' }).lastBackupAt, null);
});

test('pilot data keeps valid reviews and drops invalid or duplicated ones', () => {
  const { data, dropped } = normalizePilotData({
    schemaVersion: SCHEMA_VERSION,
    reviews: [validReview, { ...validReview }, { ...validReview, id: 'p-2', rating: 9 }, 'texto'],
  });
  assert.deepEqual(data.reviews, [validReview]);
  assert.equal(dropped, 3);
});

test('pilot data fills defaults and drops inconsistent fields', () => {
  const { data } = normalizePilotData({
    schemaVersion: SCHEMA_VERSION,
    reviews: [{
      ...validReview, status: 'raro', handledAt: '2026-12-02T00:00:00.000Z', feedbackNote: 'nota sin veredicto',
      updatedAt: undefined,
    }],
  });
  const [review] = data.reviews;
  assert.equal(review.status, 'pendiente');
  assert.equal(review.handledAt, null, 'a pending review has no handledAt');
  assert.equal(review.feedbackNote, '', 'a note without a verdict is dropped');
  assert.equal(review.updatedAt, validReview.addedAt);
});

test('backup round-trip', () => {
  const backup = createBackup({ reviews: [validReview] }, new Date('2026-12-13T12:00:00Z'));
  assert.equal(backup.kind, BACKUP_KIND);
  const result = parseBackup(JSON.stringify(backup));
  assert.equal(result.ok, true);
  assert.deepEqual(result.data.reviews, [validReview]);
  assert.equal(result.dropped, 0);
});

test('backup rejects foreign, broken or newer files with a Spanish message', () => {
  assert.equal(parseBackup('no es json').ok, false);
  assert.equal(parseBackup(JSON.stringify({ schemaVersion: 2, reviews: [] })).ok, false);
  const newer = parseBackup(JSON.stringify({ kind: BACKUP_KIND, schemaVersion: SCHEMA_VERSION + 1, reviews: [] }));
  assert.equal(newer.ok, false);
  assert.match(newer.error, /más nueva/);
  assert.equal(parseBackup(JSON.stringify({ kind: BACKUP_KIND, schemaVersion: SCHEMA_VERSION })).ok, false);
});
