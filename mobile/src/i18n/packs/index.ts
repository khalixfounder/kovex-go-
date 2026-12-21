// Interface texts translated ahead of time by scripts/build-translation-packs.mjs.
import type { Language } from '../../shared/core';
import az from './az.json';
import en from './en.json';
import kk from './kk.json';
import ky from './ky.json';
import ru from './ru.json';
import tj from './tj.json';
import tk from './tk.json';
import tr from './tr.json';
import uzCyrl from './uz-Cyrl.json';

const packs: Partial<Record<Language, Record<string, string>>> = { az, en, kk, ky, ru, tj, tk, tr, 'uz-Cyrl': uzCyrl };

export function packFor(language: Language): Record<string, string> {
  return packs[language] ?? {};
}
