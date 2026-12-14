#!/usr/bin/env node
// Turns pilot feedback into draft test cases for src/detector.test.js.
//
//   npm run feedback-cases -- ~/Descargas/toque-copia-2026-12-20.json
//
// Reads a JSON backup exported from the app ("Descargar copia") and prints, for every review the
// owner marked "Falsa alarma" or "Debió alertar", a draft case plus whether the CURRENT detector
// still gets it wrong. It only prints to the terminal: it never writes files.
//
// PRIVACY: the drafts contain real review text. Before pasting one into detector.test.js, rewrite
// it as an invented sentence that keeps the same trigger (the word or pattern that confused the
// detector) and drops names, places, phone numbers and anything else that identifies someone.
// See docs/PILOT.md, "Del feedback a nuevas pruebas".
import { readFileSync } from 'node:fs';
import { parseBackup } from '../src/schema.js';
import { classifyReview } from '../src/reviews.js';

const path = process.argv[2];
if (!path) {
  console.error('Uso: npm run feedback-cases -- <ruta a toque-copia-AAAA-MM-DD.json>');
  process.exit(1);
}

const backup = parseBackup(readFileSync(path, 'utf8'));
if (!backup.ok) {
  console.error(backup.error);
  process.exit(1);
}

const quote = (text) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, ' ')}'`;

function draft(review) {
  const now = classifyReview(review.text, review.rating);
  const isFalseAlarm = review.feedback === 'false_alarm';
  // A false alarm is fixed when the detector stops flagging it; a missed alert, when it starts.
  const fixed = isFalseAlarm ? !now.flagged : now.flagged;
  const expected = isFalseAlarm ? '[]' : "['ofensivo' /* pick: ofensivo | discriminatorio | spam | vulgar */]";
  const why = `${isFalseAlarm ? 'pilot false alarm' : 'pilot missed alert'}${review.feedbackNote ? `: ${review.feedbackNote}` : ''}`;
  return {
    fixed,
    lines: [
      `  // ${fixed ? 'already fixed by the current detector' : 'STILL WRONG'} | at the time: [${review.reasons.join(', ')}], now: [${now.motivos.join(', ')}]`,
      `  // REWRITE before committing: no real names, places or numbers`,
      `  [${quote(review.text)}, ${expected}, ${quote(why)}, { rating: ${review.rating} }],`,
    ],
  };
}

const withFeedback = backup.data.reviews.filter((r) => r.feedback === 'false_alarm' || r.feedback === 'missed');
const drafts = withFeedback.map(draft);

console.log(`// ${withFeedback.length} reviews with "Falsa alarma" or "Debió alertar" in ${path}`);
console.log(`// ${drafts.filter((d) => !d.fixed).length} still wrong with the current detector\n`);
for (const d of drafts) console.log(`${d.lines.join('\n')}\n`);
