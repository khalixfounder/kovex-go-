import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, type ReactNode, useContext, useEffect, useSyncExternalStore } from 'react';
import type { Language } from '../shared/core';
import { latinToCyrillic } from './cyrillic';
import { TranslationEngine } from './engine';
import { translateTarget } from './languages';
import { cacheToSave, seedCache } from './packCache';
import { packFor } from './packs';
import { needsTranslation } from './protect';

const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001';
const MAX_SAVED = 5000;
const storageKey = (language: Language) => `kovex.translations.${language}`;

async function fetchBatch(texts: string[], target: string): Promise<string[]> {
  const response = await fetch(`${apiUrl}/api/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texts, target }),
  });
  if (!response.ok) throw new Error(`translate ${response.status}`);
  const data: unknown = await response.json();
  const list = (data as { translations?: unknown }).translations;
  if (!Array.isArray(list) || list.length !== texts.length) throw new Error('translate: bad answer');
  return list.map((item, i) => (typeof item === 'string' ? item : texts[i]));
}

// One engine for the whole app, so imperative code (alerts, confirms) shares the cache.
let currentLanguage: Language = 'uz-Latn';
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const persist = (cache: Record<string, string>) => {
  const language = currentLanguage;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const entries = Object.entries(cacheToSave(cache, packFor(language)));
    const kept = Object.fromEntries(entries.slice(Math.max(0, entries.length - MAX_SAVED)));
    AsyncStorage.setItem(storageKey(language), JSON.stringify(kept))
      .catch((error: unknown) => console.error('Could not save translations:', error));
  }, 1500);
};
let postProcess: ((text: string) => string) | undefined;

// Ўзбекча is Uzbek from the service turned into Cyrillic, so the script step sits in the fetch.
const engine = new TranslationEngine({
  target: translateTarget(currentLanguage),
  initial: packFor(currentLanguage),
  fetchBatch: async (texts, target) => {
    const out = await fetchBatch(texts, target);
    return postProcess ? out.map(postProcess) : out;
  },
  persist,
});

const LanguageContext = createContext<Language>('uz-Latn');
export const useReaderLanguage = () => useContext(LanguageContext);

async function switchLanguage(language: Language) {
  currentLanguage = language;
  postProcess = language === 'uz-Cyrl' ? latinToCyrillic : undefined;
  // Drop answers for the old language at once; the bundled pack is there at once,
  // and the device's own cache goes on top when it is read.
  const pack = packFor(language);
  engine.setTarget(translateTarget(language), pack);
  try {
    const saved = await AsyncStorage.getItem(storageKey(language));
    const parsed: unknown = saved ? JSON.parse(saved) : null;
    if (currentLanguage !== language || !parsed || typeof parsed !== 'object') return;
    const initial = Object.fromEntries(Object.entries(parsed as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
    engine.setTarget(translateTarget(language), seedCache(pack, initial));
  } catch (error) {
    console.error('Could not read translations:', error);
  }
}

export function TranslatorProvider({ language, children }: { language: Language; children: ReactNode }) {
  useEffect(() => { void switchLanguage(language); }, [language]);
  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;
}

const subscribe = (listener: () => void) => engine.subscribe(listener);

/** Leading and trailing spaces stay outside the translation, so "Jami " keeps its gap. */
function split(text: string): [string, string, string] {
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  return match ? [match[1], match[2], match[3]] : ['', text, ''];
}

/** The text in the reader's language: the original at once, the translation when it arrives. */
export function useTranslated(text: string | undefined): string | undefined {
  const language = useReaderLanguage();
  const [lead, core, trail] = split(text ?? '');
  const wanted = !!text && needsTranslation(core);
  const found = useSyncExternalStore(subscribe, () => (wanted ? engine.peek(core) : undefined), () => undefined);
  useEffect(() => {
    if (wanted && engine.peek(core) === undefined) void engine.request(core);
  }, [wanted, core, language]);
  if (!wanted || found === undefined) return text;
  return lead + found + trail;
}

/** For imperative code: the translation, or the original after `timeoutMs`. */
export function translateNow(text: string, timeoutMs = 1500): Promise<string> {
  const [lead, core, trail] = split(text);
  if (!needsTranslation(core)) return Promise.resolve(text);
  return Promise.race([
    engine.request(core).then((out) => lead + out + trail),
    new Promise<string>((resolve) => setTimeout(() => resolve(text), timeoutMs)),
  ]);
}

/** Synchronous: the cached translation, or the original (and asks for it for next time). */
export function peekTranslation(text: string): string {
  const [lead, core, trail] = split(text);
  if (!needsTranslation(core)) return text;
  const found = engine.peek(core);
  if (found === undefined) { void engine.request(core); return text; }
  return lead + found + trail;
}
