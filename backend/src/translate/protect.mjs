// Parts of a string a translator must never touch: prices, units, phones,
// dates, times and brand words. Each becomes a notranslate span holding its index,
// so Google (format=html) and the OpenAI fallback both pass it through untouched.

const notLetterBefore = '(?<![\\p{L}\\p{N}])';
const notLetterAfter = '(?![\\p{L}\\p{N}])';
const units = ['°C', '°', '%', 'm³', 'm²', 'km/h', 'km', 'kg', 'USD', 'UZS', 'RUB', 'KZT', 'TJS', 'EUR', 'so[\'‘’]m', 'сум', 'руб', 'тг', 't', 'm', 's'];
const number = '\\d+(?:[ \\u00A0\\u202F]\\d{3})*(?:[.,]\\d+)?';
const brandWords = ['KoveX Go', 'KoveX', 'FTL', 'LTL', 'ADR', 'CMR', 'SOS', 'GPS', 'WhatsApp', 'SMS', 'Payme', 'Click', 'Uzcard', 'UZS', 'USD', 'RUB', 'TJS', 'KZT', 'EUR'];

const PROTECTED = new RegExp([
  // Glossary sentinels put in by glossary.mjs.
  '\\uE010\\d+\\uE011',
  // Phones: +998 90 123 45 67, +7 (701) 123-45-67
  '\\+\\d{1,3}(?:[ \\-]?\\(?\\d{1,4}\\)?){2,6}',
  // Dates: 20.12.2026, 20/12/26
  `${notLetterBefore}\\d{1,2}[./]\\d{1,2}[./]\\d{2,4}${notLetterAfter}`,
  // Times: 14:05, 14:05:30
  `${notLetterBefore}\\d{1,2}:\\d{2}(?::\\d{2})?${notLetterAfter}`,
  // Money and measures: $3 200, 1 400 USD, 20 t, 12 m³, +4 °C, 30s
  `${notLetterBefore}(?:[$€₽£]\\s?)?[+\\-−]?${number}(?:\\s?(?:${units.join('|')})${notLetterAfter})?`,
  `${notLetterBefore}(?:${brandWords.join('|')})${notLetterAfter}`,
].join('|'), 'gu');

const escapeHtml = (text) => text
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: '\u00A0' };
const decodeHtml = (text) => text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, code) => {
  const lower = code.toLowerCase();
  if (lower.startsWith('#x')) return String.fromCodePoint(parseInt(lower.slice(2), 16));
  if (lower.startsWith('#')) return String.fromCodePoint(Number(lower.slice(1)));
  return NAMED[lower] ?? whole;
});

export const tokenSpan = (index) => `<span class="notranslate">⟦${index}⟧</span>`;

export function protect(text) {
  const tokens = [];
  let masked = '';
  let last = 0;
  for (const match of text.matchAll(PROTECTED)) {
    masked += escapeHtml(text.slice(last, match.index)) + tokenSpan(tokens.length);
    tokens.push(match[0]);
    last = match.index + match[0].length;
  }
  masked += escapeHtml(text.slice(last));
  return { masked, tokens };
}

export function unprotect(translated, tokens) {
  const hold = (_, index) => `\uE000${index}\uE001`;
  const plain = translated
    .replace(/<span\b[^>]*>\s*⟦(\d+)⟧\s*<\/span\s*>/g, hold)
    .replace(/⟦(\d+)⟧/g, hold)
    .replace(/<[^>]*>/g, '');
  return decodeHtml(plain).replace(/\uE000(\d+)\uE001/g, (_, index) => tokens[Number(index)] ?? '');
}

/** False when only protected parts, digits, spaces and punctuation are left. */
export function needsTranslation(text) {
  const { masked } = protect(text);
  const rest = decodeHtml(masked.replace(/<span class="notranslate">⟦\d+⟧<\/span>/g, ''));
  return /\p{L}/u.test(rest);
}
