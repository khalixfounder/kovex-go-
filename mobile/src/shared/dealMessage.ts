import { isLanguage } from '../i18n/languages';
import type { Language } from './core';

/** lang: the language the author wrote in, so a reader in the same language skips translation. */
export type DealMessage = { id: string; from: string; name: string; text: string; at: string; read?: boolean; lang?: Language };

export function isDealMessage(value: unknown): value is DealMessage {
  if (typeof value !== 'object' || value === null) return false;
  const m = value as Record<string, unknown>;
  return typeof m.text === 'string' && typeof m.from === 'string' && (m.lang === undefined || isLanguage(m.lang));
}
