import { readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { applyGlossary, restoreGlossary } from './glossary.mjs';
import { protect, unprotect } from './protect.mjs';

const MAX_CACHE = 20_000;

/**
 * Translates strings for one target: glossary terms and protected parts are kept,
 * what is left goes to the provider in one call, and results are cached by target.
 */
export function createTranslateService({ provider, cacheFile }) {
  const cache = new Map();
  if (cacheFile) {
    try {
      const saved = JSON.parse(readFileSync(cacheFile, 'utf8'));
      for (const [key, value] of Object.entries(saved)) {
        if (value && typeof value.text === 'string') cache.set(key, { text: value.text, source: String(value.source ?? '') });
      }
    } catch {
      // No cache yet.
    }
  }
  let writeTimer = null;
  const persist = () => {
    if (!cacheFile || writeTimer) return;
    writeTimer = setTimeout(() => {
      writeTimer = null;
      mkdir(dirname(cacheFile), { recursive: true })
        .then(() => writeFile(cacheFile, JSON.stringify(Object.fromEntries(cache))))
        .catch((error) => console.error('Could not save translation cache:', error));
    }, 1000);
    writeTimer.unref?.();
  };
  const remember = (key, value) => {
    cache.delete(key);
    cache.set(key, value);
    if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
    persist();
  };

  return {
    async translate(texts, target) {
      const results = new Array(texts.length);
      const pending = new Map(); // masked → { tokens, glossary, keys, indices }
      texts.forEach((text, index) => {
        const key = `${target}\u0000${text}`;
        const hit = cache.get(key);
        if (hit) { results[index] = hit; return; }
        const glossary = applyGlossary(text, target);
        const { masked, tokens } = protect(glossary.text);
        const rest = masked.replace(/<span class="notranslate">⟦\d+⟧<\/span>/g, '');
        if (!/\p{L}/u.test(rest.replace(/&[a-z#0-9]+;/gi, ''))) {
          const value = { text: restoreGlossary(unprotect(masked, tokens), glossary.tokens), source: '' };
          results[index] = value;
          remember(key, value);
          return;
        }
        const entry = pending.get(masked) ?? { tokens, glossary: glossary.tokens, keys: [], indices: [] };
        entry.keys.push(key);
        entry.indices.push(index);
        pending.set(masked, entry);
      });
      if (pending.size > 0) {
        const masked = [...pending.keys()];
        const translated = await provider(masked, target);
        masked.forEach((item, i) => {
          const entry = pending.get(item);
          const out = translated[i];
          const value = {
            text: restoreGlossary(unprotect(out?.text ?? item, entry.tokens), entry.glossary),
            source: String(out?.source ?? ''),
          };
          for (const index of entry.indices) results[index] = value;
          for (const key of entry.keys) remember(key, value);
        });
      }
      return results;
    },
  };
}

