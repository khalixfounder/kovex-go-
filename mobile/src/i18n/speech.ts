import type { Language } from '../shared/core';
import { baseLanguage } from './languages';

// Spoken text (navigator prompts, assistant answers read aloud) in the reader's language.

/** The hand-written voice copy: Uzbek, Russian or English. */
export type VoiceLang = 'uz' | 'ru' | 'en';

const tags: Record<Language, string> = {
  'uz-Latn': 'uz-UZ',
  'uz-Cyrl': 'uz-UZ',
  ru: 'ru-RU',
  tj: 'tg-TJ',
  en: 'en-US',
  kk: 'kk-KZ',
  ky: 'ky-KG',
  tk: 'tk-TM',
  tr: 'tr-TR',
  az: 'az-AZ',
};

/** BCP-47 tag for the speech engine. */
export function speechTag(language: Language): string {
  return tags[language];
}

/** Which voice copy a reader starts from: Tajik, Kazakh and Kyrgyz from Russian; Turkic Latin languages from English. */
export function voiceCopyLanguage(language: Language): VoiceLang {
  const base = baseLanguage(language);
  if (base === 'ru' || base === 'tj') return 'ru';
  if (base === 'en') return 'en';
  return 'uz';
}

/**
 * True when the voice copy is not already in the reader's language, so it goes through the translator.
 * Uzbek Cyrillic readers hear the Latin copy: speech engines read Latin Uzbek, not Cyrillic.
 */
export function needsSpokenTranslation(language: Language): boolean {
  return !(language === 'uz-Latn' || language === 'uz-Cyrl' || language === 'ru' || language === 'en');
}
