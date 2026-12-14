import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateReviewInput, createPilotReview, updatePilotReview, setPilotStatus, setPilotFeedback, toCardModel,
  feedbackStats, median, formatDuration, localDay, newReviewId, lastBackupText,
} from './pilot.js';

// All texts are invented. Never put real reviews here (see CLAUDE.md).
const T0 = new Date('2026-12-01T15:00:00.000Z');
const minutesLater = (n) => new Date(T0.getTime() + n * 60000);
const input = (overrides = {}) => ({ author: 'Ana', rating: 5, text: 'Muy rico todo', date: '2026-12-01', ...overrides });
const make = (overrides, id = 'p-test') => createPilotReview(validateReviewInput(input(overrides), '2026-12-13').values, T0, id);

test('validation accepts a normal review and trims fields', () => {
  const result = validateReviewInput(input({ author: '  Ana   María ', text: '  hola  ' }), '2026-12-13');
  assert.deepEqual(result, { ok: true, values: { author: 'Ana María', rating: 5, text: 'hola', date: '2026-12-01' } });
});

test('validation returns Spanish errors per field', () => {
  const result = validateReviewInput({ author: 'x'.repeat(41), rating: '', text: '', date: '2026-12-20' }, '2026-12-13');
  assert.equal(result.ok, false);
  assert.deepEqual(Object.keys(result.errors).sort(), ['author', 'date', 'rating']);
  assert.match(result.errors.date, /futura/);
});

test('rating-only reviews (no text, no author) are allowed', () => {
  assert.equal(validateReviewInput(input({ author: '', text: '' }), '2026-12-13').ok, true);
});

test('a new review goes through the detector', () => {
  const offensive = make({ rating: 1, text: 'El mesero es un idiota' });
  assert.equal(offensive.flagged, true);
  assert.deepEqual(offensive.reasons, ['ofensivo']);
  assert.equal(offensive.action, 'reportar');
  assert.equal(offensive.status, 'pendiente');
  assert.equal(offensive.addedAt, T0.toISOString());

  const low = make({ rating: 2, text: 'La comida llegó fría' });
  assert.equal(low.flagged, false);
  assert.equal(low.action, 'responder');
});

test('status changes record handledAt, and going back to pending clears it', () => {
  const handled = setPilotStatus(make({ rating: 1, text: 'idiota' }), 'reportada', minutesLater(30));
  assert.equal(handled.handledAt, minutesLater(30).toISOString());
  assert.equal(setPilotStatus(handled, 'pendiente').handledAt, null);
});

test('functions never mutate the review they receive', () => {
  const review = Object.freeze(make({ rating: 1, text: 'idiota' }));
  assert.doesNotThrow(() => {
    setPilotStatus(review, 'reportada');
    setPilotFeedback(review, 'useful', 'nota');
    updatePilotReview(review, input());
  });
});

test('an edit that changes the queue resets status and feedback; a typo fix keeps them', () => {
  let review = make({ rating: 1, text: 'El mesero es un idiota' });
  review = setPilotFeedback(setPilotStatus(review, 'reportada', minutesLater(5)), 'useful', '', minutesLater(6));

  const typoFix = updatePilotReview(review, validateReviewInput(input({ rating: 1, text: 'El mesero es un idiota!' })).values);
  assert.equal(typoFix.status, 'reportada');
  assert.equal(typoFix.feedback, 'useful');

  const noLongerFlagged = updatePilotReview(review, validateReviewInput(input({ rating: 5, text: 'Todo bien' })).values);
  assert.equal(noLongerFlagged.flagged, false);
  assert.equal(noLongerFlagged.status, 'pendiente');
  assert.equal(noLongerFlagged.handledAt, null);
  assert.equal(noLongerFlagged.feedback, null);
});

test('"Debió alertar" puts a non-flagged review in the report queue', () => {
  const review = setPilotFeedback(make({ rating: 4, text: 'Texto ambiguo' }), 'missed', 'era un insulto local');
  const card = toCardModel(review);
  assert.equal(card.accion, 'reportar');
  assert.equal(card.feedbackNote, 'era un insulto local');
  assert.equal(toCardModel(setPilotFeedback(review, null)).accion, null);
});

test('median', () => {
  assert.equal(median([]), null);
  assert.equal(median([5]), 5);
  assert.equal(median([9, 1, 5]), 5);
  assert.equal(median([4, 1, 3, 2]), 2.5);
});

test('feedbackStats computes precision, missed rate and median response time', () => {
  const flagged = (id) => make({ rating: 1, text: 'Eres un idiota' }, id);
  const reviews = [
    setPilotStatus(setPilotFeedback(flagged('a'), 'useful'), 'reportada', minutesLater(10)),
    setPilotStatus(setPilotFeedback(flagged('b'), 'useful'), 'reportada', minutesLater(30)),
    setPilotStatus(setPilotFeedback(flagged('c'), 'false_alarm'), 'revisada', minutesLater(60)),
    flagged('d'), // no feedback yet
    setPilotFeedback(make({ rating: 3, text: 'Algo raro' }, 'e'), 'missed'),
    make({ rating: 5, text: 'Excelente' }, 'f'),
  ];
  const stats = feedbackStats(reviews);
  assert.equal(stats.total, 6);
  assert.equal(stats.flagged, 4);
  assert.equal(stats.useful, 2);
  assert.equal(stats.falseAlarm, 1);
  assert.equal(stats.missed, 1);
  assert.equal(stats.awaitingFeedback, 1);
  assert.equal(stats.precision, 2 / 3);
  assert.equal(stats.missedRate, 1 / 3);
  assert.equal(stats.handled, 3);
  assert.equal(stats.medianResponseMs, 30 * 60000);
});

test('feedbackStats with no data returns nulls instead of dividing by zero', () => {
  const stats = feedbackStats([]);
  assert.equal(stats.precision, null);
  assert.equal(stats.missedRate, null);
  assert.equal(stats.medianResponseMs, null);
});

test('formatDuration', () => {
  assert.equal(formatDuration(null), '–');
  assert.equal(formatDuration(90_000), '2 min');
  assert.equal(formatDuration(2 * 3600_000), '2 h');
  assert.equal(formatDuration(3 * 86400_000), '3 días');
});

test('localDay uses the local calendar day and ids look right', () => {
  assert.match(localDay(new Date(2026, 0, 5, 23, 59)), /^2026-01-05$/);
  assert.match(newReviewId(T0, () => 0.5), /^p-[a-z0-9]+-[a-z0-9]{4}$/);
});

test('lastBackupText', () => {
  const format = (date) => date.toISOString().slice(0, 10);
  assert.equal(lastBackupText(null, format), 'Sin copias todavía');
  assert.equal(lastBackupText('no es fecha', format), 'Sin copias todavía');
  assert.equal(lastBackupText('2026-12-13T15:00:00.000Z', format), 'Última copia: 2026-12-13');
});
