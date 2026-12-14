import { test } from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, toCsv, pilotCsv } from './csv.js';

// Invented data only.
const review = {
  id: 'p-1',
  author: 'Ana',
  rating: 1,
  text: 'Dijo "hola", y se fue\nsegunda línea',
  date: '2026-12-01',
  flagged: true,
  reasons: ['ofensivo', 'discriminatorio'],
  action: 'reportar',
  status: 'reportada',
  feedback: 'useful',
  feedbackNote: '=nota',
  feedbackAt: '2026-12-01T15:10:00.000Z',
  addedAt: '2026-12-01T15:00:00.000Z',
  updatedAt: '2026-12-01T15:00:00.000Z',
  handledAt: '2026-12-01T15:30:00.000Z',
};

const lines = (csv) => csv.replace(/^﻿/, '').trimEnd().split('\r\n');

test('csvCell quotes commas, quotes and newlines', () => {
  assert.equal(csvCell('simple'), 'simple');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('dijo "hola"'), '"dijo ""hola"""');
  assert.equal(csvCell('a\nb'), '"a\nb"');
  assert.equal(csvCell(null), '');
  assert.equal(csvCell(0), '0');
});

test('csvCell defuses spreadsheet formulas in text, not in numbers', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(csvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(csvCell(-1), '-1');
});

test('toCsv starts with a BOM and uses CRLF', () => {
  const csv = toCsv(['a', 'b'], [[1, 2]]);
  assert.ok(csv.startsWith('﻿'));
  assert.equal(csv, '﻿a,b\r\n1,2\r\n');
});

test('pilot CSV excludes text, notes and author by default', () => {
  const csv = pilotCsv([review]);
  assert.deepEqual(lines(csv), [
    'id,date,rating,flagged,reasons,status,feedback,added_at,handled_at',
    'p-1,2026-12-01,1,1,ofensivo|discriminatorio,reportada,useful,2026-12-01T15:00:00.000Z,2026-12-01T15:30:00.000Z',
  ]);
  assert.ok(!csv.includes('hola') && !csv.includes('Ana') && !csv.includes('nota'));
});

test('pilot CSV includes text and notes only when asked', () => {
  const csv = pilotCsv([review], { includeText: true });
  const [header] = lines(csv);
  assert.equal(header, 'id,date,rating,flagged,reasons,status,feedback,added_at,handled_at,feedback_note,text');
  assert.ok(csv.includes('"Dijo ""hola"", y se fue\nsegunda línea"'));
  assert.ok(csv.includes(",'=nota,"));
  assert.ok(!csv.includes('Ana'));
});

test('pending review without feedback leaves empty cells', () => {
  const pending = { ...review, flagged: false, reasons: [], status: 'pendiente', feedback: null, handledAt: null };
  assert.equal(lines(pilotCsv([pending]))[1], 'p-1,2026-12-01,1,0,,pendiente,,2026-12-01T15:00:00.000Z,');
});
