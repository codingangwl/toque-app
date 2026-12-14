// CSV export of pilot data, for analysis in Excel, Google Sheets or pandas. Pure functions.

// Review text and the owner's notes may contain names and personal data, so they're only
// exported when the owner ticks "Incluir texto". Author names are never exported to CSV.
export const CSV_COLUMNS = ['id', 'date', 'rating', 'flagged', 'reasons', 'status', 'feedback', 'added_at', 'handled_at'];
export const CSV_TEXT_COLUMNS = ['feedback_note', 'text'];

/**
 * Quotes a value when needed (RFC 4180) and defuses spreadsheet formulas: a review that starts
 * with "=" would otherwise run as a formula when the file is opened in Excel.
 */
export function csvCell(value) {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header, rows) {
  // CRLF line endings and a BOM so Excel opens accents (ñ, é) correctly.
  return `﻿${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

export function pilotCsv(reviews, { includeText = false } = {}) {
  const header = includeText ? [...CSV_COLUMNS, ...CSV_TEXT_COLUMNS] : CSV_COLUMNS;
  const rows = reviews.map((r) => {
    const row = [
      r.id,
      r.date,
      r.rating,
      r.flagged ? 1 : 0, // 1/0 instead of true/false so a SUM() counts the alerts
      r.reasons.join('|'),
      r.status,
      r.feedback ?? '',
      r.addedAt,
      r.handledAt ?? '',
    ];
    return includeText ? [...row, r.feedbackNote, r.text] : row;
  });
  return toCsv(header, rows);
}
