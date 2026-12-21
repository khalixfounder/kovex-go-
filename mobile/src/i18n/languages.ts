import type { Language } from '../shared/core';

export const LANGUAGES: readonly Language[] = ['uz-Latn', 'uz-Cyrl', 'ru', 'tj', 'en', 'kk', 'ky', 'tk', 'tr', 'az'];

export const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);

/** Google Translate code for a language. Ўзбекча is Uzbek (Latin) turned into Cyrillic on the phone. */
export function translateTarget(language: Language): string {
  if (language === 'uz-Latn' || language === 'uz-Cyrl') return 'uz';
  if (language === 'tj') return 'tg';
  return language;
}

/** The five languages with hand-written copy in the code. */
export type BaseLanguage = 'uz-Latn' | 'uz-Cyrl' | 'ru' | 'tj' | 'en';

/**
 * Which hand-written copy a newer language starts from before the translator converts it:
 * Kazakh and Kyrgyz readers know Russian, the rest read the English copy.
 */
export function baseLanguage(language: Language): BaseLanguage {
  if (language === 'kk' || language === 'ky') return 'ru';
  if (language === 'tk' || language === 'tr' || language === 'az') return 'en';
  return language;
}

/** A supported language for a BCP-47 locale such as "uz-Cyrl-UZ" or "kk-KZ"; null when unsupported. */
export function deviceLanguageFrom(locale: string | undefined | null): Language | null {
  if (!locale) return null;
  const lower = locale.toLowerCase();
  if (lower.startsWith('uz-cyrl')) return 'uz-Cyrl';
  const code = lower.split(/[-_]/)[0];
  if (code === 'uz') return 'uz-Latn';
  if (code === 'tg') return 'tj';
  return isLanguage(code) ? code : null;
}

/** The phone's (or browser's) language, when it is one KoveX supports. */
export function deviceLanguage(): Language | null {
  try {
    const web = typeof navigator !== 'undefined' && typeof navigator.language === 'string' ? navigator.language : null;
    return deviceLanguageFrom(web ?? Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    return null;
  }
}
