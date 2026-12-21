import type { Language } from '../shared/core';
import { mapUnprotected } from './protect';

const APOSTROPHES = '‘\'ʻ`’ʼ';
const isApostrophe = (ch: string | undefined) => !!ch && APOSTROPHES.includes(ch);
const isLetter = (ch: string | undefined) => !!ch && /\p{L}/u.test(ch);
const isUpper = (ch: string) => ch !== ch.toLowerCase() && ch === ch.toUpperCase();

// Uzbek Latin → Cyrillic, single letters.
const UZ_SINGLE: Record<string, string> = {
  a: 'а', b: 'б', c: 'с', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м',
  n: 'н', o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'х', y: 'й', z: 'з',
};
const UZ_DIGRAPH: Record<string, string> = { sh: 'ш', ch: 'ч', yo: 'ё', yu: 'ю', ya: 'я', ye: 'е' };

/** Case of the output follows the source: "Sh" → "Ш", "SH" → "Ш", "sh" → "ш". */
const withCase = (source: string, out: string) => (isUpper(source[0]) ? out.toUpperCase() : out);

function uzbekLatinToCyrillic(part: string): string {
  let out = '';
  for (let i = 0; i < part.length; i += 1) {
    const ch = part[i];
    const lower = ch.toLowerCase();
    const next = part[i + 1];
    const pair = (lower + (next ?? '').toLowerCase());
    // o‘ → ў, g‘ → ғ
    if ((lower === 'o' || lower === 'g') && isApostrophe(next)) {
      out += withCase(ch, lower === 'o' ? 'ў' : 'ғ');
      i += 1;
      continue;
    }
    // "yo‘l" is й + ў, not ё + ъ
    if (pair === 'yo' && isApostrophe(part[i + 2])) {
      out += withCase(ch, 'й');
      continue;
    }
    if (UZ_DIGRAPH[pair]) {
      out += withCase(ch, UZ_DIGRAPH[pair]);
      i += 1;
      continue;
    }
    if (lower === 'e' && !isLetter(part[i - 1])) {
      out += withCase(ch, 'э');
      continue;
    }
    if (isApostrophe(ch) && isLetter(part[i - 1])) {
      out += 'ъ';
      continue;
    }
    const mapped = UZ_SINGLE[lower];
    out += mapped ? withCase(ch, mapped) : ch;
  }
  return out;
}

/** Uzbek Latin text in Uzbek Cyrillic; numbers, prices and codes (FTL, SMS…) stay as they are. */
export const latinToCyrillic = (text: string) => mapUnprotected(text, uzbekLatinToCyrillic);

// Latin → Cyrillic for names in the other Cyrillic languages (Alisher → Алишер).
const RU_SINGLE: Record<string, string> = { ...UZ_SINGLE, h: 'х', q: 'к', j: 'дж', x: 'кс', w: 'в', c: 'к' };
const RU_DIGRAPH: Record<string, string> = { sh: 'ш', ch: 'ч', zh: 'ж', kh: 'х', ts: 'ц', yo: 'ё', yu: 'ю', ya: 'я', ye: 'е' };

function russianLatinToCyrillic(part: string): string {
  let out = '';
  for (let i = 0; i < part.length; i += 1) {
    const ch = part[i];
    const lower = ch.toLowerCase();
    const pair = lower + (part[i + 1] ?? '').toLowerCase();
    if (RU_DIGRAPH[pair]) {
      out += withCase(ch, RU_DIGRAPH[pair]);
      i += 1;
      continue;
    }
    if (isApostrophe(ch)) continue;
    const mapped = RU_SINGLE[lower];
    out += mapped ? (isUpper(ch) ? mapped[0].toUpperCase() + mapped.slice(1) : mapped) : ch;
  }
  return out;
}

// Cyrillic → Latin. Central Asian names read best with х → h (Шахзод → Shahzod).
const CYR_LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l',
  м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'shch', ъ: '’', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
  ў: 'o‘', қ: 'q', ғ: 'g‘', ҳ: 'h', ә: 'a', ө: 'o', ү: 'u', ұ: 'u', і: 'i', ң: 'ng', һ: 'h', ӣ: 'i', ӯ: 'u', ҷ: 'j',
};

function cyrillicToLatin(part: string, uzbek: boolean): string {
  let out = '';
  for (const ch of part) {
    const lower = ch.toLowerCase();
    let mapped = CYR_LATIN[lower];
    if (mapped === undefined) { out += ch; continue; }
    if (!uzbek && lower === 'ж') mapped = 'zh';
    if (!uzbek && lower === 'ъ') mapped = '';
    out += isUpper(ch) && mapped ? mapped[0].toUpperCase() + mapped.slice(1) : mapped;
  }
  return out;
}

export const scriptOf = (language: Language): 'latin' | 'cyrillic' =>
  language === 'ru' || language === 'kk' || language === 'ky' || language === 'tj' || language === 'uz-Cyrl' ? 'cyrillic' : 'latin';

/** Names and addresses only change script, never words (Alisher ↔ Алишер). */
export function toScript(text: string, script: 'latin' | 'cyrillic', language: Language): string {
  const uzbek = language === 'uz-Latn' || language === 'uz-Cyrl';
  if (script === 'cyrillic') {
    if (!/[A-Za-z]/.test(text)) return text;
    return mapUnprotected(text, uzbek ? uzbekLatinToCyrillic : russianLatinToCyrillic);
  }
  if (!/[\u0400-\u04FF]/.test(text)) return text;
  return mapUnprotected(text, (part) => cyrillicToLatin(part, uzbek));
}
