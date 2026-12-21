// The parts of a string that translation and script changes never touch. Same rules as
// backend/src/translate/protect.mjs: phones, dates, times, money and measures, brand words.

const before = '(?<![\\p{L}\\p{N}])';
const after = '(?![\\p{L}\\p{N}])';
const units = ['°C', '°', '%', 'm³', 'm²', 'km/h', 'km', 'kg', 'USD', 'UZS', 'RUB', 'KZT', 'TJS', 'EUR', 'so[\'‘’]m', 'сум', 'руб', 'тг', 't', 'm', 's'];
const number = '\\d+(?:[ \\u00A0\\u202F]\\d{3})*(?:[.,]\\d+)?';
export const BRAND_WORDS = ['KoveX Go', 'KoveX', 'FTL', 'LTL', 'ADR', 'CMR', 'SOS', 'GPS', 'WhatsApp', 'SMS', 'Payme', 'Click', 'Uzcard', 'UZS', 'USD', 'RUB', 'TJS', 'KZT', 'EUR'];

export const PROTECTED_SOURCE = [
  '\\+\\d{1,3}(?:[ \\-]?\\(?\\d{1,4}\\)?){2,6}',
  `${before}\\d{1,2}[./]\\d{1,2}[./]\\d{2,4}${after}`,
  `${before}\\d{1,2}:\\d{2}(?::\\d{2})?${after}`,
  `${before}(?:[$€₽£]\\s?)?[+\\-−]?${number}(?:\\s?(?:${units.join('|')})${after})?`,
  `${before}(?:${BRAND_WORDS.join('|')})${after}`,
].join('|');

export const protectedPattern = () => new RegExp(PROTECTED_SOURCE, 'gu');

/**
 * False when only protected parts, spaces and punctuation are left, or a lone letter
 * (an avatar initial, a map marker): nothing to translate.
 */
export function needsTranslation(text: string) {
  return /\p{L}[^]*\p{L}/u.test(text.replace(protectedPattern(), ''));
}

/** Runs `change` on the unprotected stretches of `text` only. */
export function mapUnprotected(text: string, change: (part: string) => string) {
  let out = '';
  let last = 0;
  for (const match of text.matchAll(protectedPattern())) {
    out += change(text.slice(last, match.index)) + match[0];
    last = (match.index ?? 0) + match[0].length;
  }
  return out + change(text.slice(last));
}
