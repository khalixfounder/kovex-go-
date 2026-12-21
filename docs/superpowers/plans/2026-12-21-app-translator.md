# App-wide Translator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** (spec items 1–13) Every piece of text a KoveX Go user reads appears in the language they picked, like Google Translate on a web page, with no change to the design.

**Architecture:** The backend gets `POST /api/translate`, which masks numbers and codes, calls Google Cloud Translation (or OpenAI when no Google key is set), and caches results. The app gets a translation engine (batching + on-device cache) behind a React provider, plus drop-in `Text`, `TextInput`, `Pressable` and `Alert` from `src/i18n` with the same props and look as React Native's. A codemod switches every import to them, so all screens are covered without touching their markup.

**Tech Stack:** Node 20 `node:http` + `node:test` (backend); Expo SDK 54, React Native 0.81 + react-native-web, AsyncStorage, `tsx --test` (app).

**Spec:** `docs/superpowers/specs/2026-12-21-app-translator-design.md`

## Global Constraints

- Only the language changes: no new buttons, badges, spinners or style changes anywhere. Wrappers render exactly the props/styles they receive.
- The translation API key never ships in the app; the app only calls `${process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/translate`.
- Backend provider: Google Cloud Translation v2 REST when `GOOGLE_TRANSLATE_API_KEY` is set; otherwise OpenAI (`OPENAI_API_KEY`, `OPENAI_MODEL`, default `gpt-4o-mini`); with neither, the endpoint answers 503 and the app shows original text.
- Never altered by translation: numbers with their currency/unit (`$3 200`, `1 400 USD`, `20 t`, `12 m³`, `+4 °C`, `30s`), phone numbers, dates/times (`20.12.2026`, `14:05`), and the words `FTL`, `LTL`, `ADR`, `CMR`, `SOS`, `GPS`, `KoveX Go`, `KoveX`, `WhatsApp`, `SMS`, `Payme`, `Click`, `Uzcard`.
- Original text shows at once; the translation replaces it when it arrives; no network → original stays.
- Languages (value → label → translation target): `uz-Latn` O‘zbekcha → `uz`; `uz-Cyrl` Ўзбекча → `uz` then Latin→Cyrillic on the phone; `ru` Русский → `ru`; `tj` Тоҷикӣ → `tg`; `en` English → `en`; `kk` Қазақша → `kk`; `ky` Кыргызча → `ky`; `tk` Türkmençe → `tk`; `tr` Türkçe → `tr`; `az` Azərbaycan → `az`.
- Request limits: ≤ 50 strings and ≤ 20 000 characters per `/api/translate` call; each string ≤ 5 000 characters; 120 requests/minute per IP.
- Before declaring done: `cd backend && npm test`; `cd mobile && npm test && npx tsc --noEmit && npx expo lint` (no new warnings beyond the existing 9).

## Review Focus

1. A price or phone number inside a sentence ("Narx: $3 200, tel +998 90 123 45 67") → comes back with the number byte-for-byte unchanged. (Task 1 test `protect round-trips numbers inside sentences`.)
2. Backend down / no key / 503 → every screen still shows the original text, nothing blank, no endless retries. (Task 2 test `failed batch resolves to the original and is retried later`; Task 3 browser check 3c.)
3. Switching language while a batch is in flight → no text from the previous language appears afterwards. (Task 2 test `results for an old target are ignored`.)
4. Mixed `<Text>` children (`<Text>Jami {total} t · <Text style={b}>olindi</Text></Text>`) → strings translate, nested styled parts keep their style, numbers stay. (Task 3 browser check 3b.)
5. The same string on 40 load cards → sent once, not 40 times. (Task 2 test `dedupes within a batch and across cache`.)
6. An address like "Juma shahri" or a name like "Alisher" → never word-translated. (Task 5 tests.)

---

### Task 1: Backend translation endpoint

**Files:**
- Create: `backend/src/translate/protect.mjs`, `backend/src/translate/providers.mjs`, `backend/src/translate/service.mjs`
- Create: `backend/src/translate/translate.test.mjs`
- Modify: `backend/src/server.mjs` (route + `/health` field), `backend/.env.example` (`GOOGLE_TRANSLATE_API_KEY=`), `backend/package.json` (`"test": "node --test src/translate/"`)
- Ignore in git: `backend/.cache/`

**Interfaces:**
- Produces:
  - `protect(text: string): { masked: string; tokens: string[] }` — each protected token becomes `<span class="notranslate">⟦i⟧</span>`; the rest is HTML-escaped.
  - `unprotect(translated: string, tokens: string[]): string` — puts tokens back by index, decodes HTML entities, drops any other tags.
  - `needsTranslation(text: string): boolean` — false when nothing but protected tokens, digits, spaces and punctuation remain.
  - `createTranslateService({ provider, cacheFile }: { provider: (masked: string[], target: string) => Promise<{ text: string; source: string }[]>; cacheFile?: string }): { translate(texts: string[], target: string): Promise<{ text: string; source: string }[]> }` — skips `needsTranslation === false`, serves cache, sends the rest to `provider` in one call, writes cache (debounced JSON file).
  - `applyGlossary(text: string, target: string): { text: string; tokens: string[] }` in `backend/src/translate/glossary.mjs` — glossary terms (case-insensitive, whole words) become protected tokens whose restored value is the target-language term; glossary data lives in the same file as `{ term: { ru, kk, ky, tg, en, tr, az, tk, uz } }`, at least: Tent, Furgon, Refrijerator, Ochiq platforma, Bort, Bron, Bron qilish, Yuk egasi, Haydovchi, Tashuvchi, Ekspeditor, Navalom, Palleta.
  - `googleProvider(apiKey: string)`, `openaiProvider(client, model)` — same signature as `provider`. Google: `POST https://translation.googleapis.com/language/translate/v2?key=…` JSON `{ q, target, format: 'html' }` → `data.translations[i].translatedText`, `.detectedSourceLanguage`. OpenAI: JSON mode, system prompt "Translate each item into <target>. Keep every `<span class=\"notranslate\">…</span>` exactly. Reply {\"items\":[{\"text\",\"source\"}]}".
  - HTTP: `POST /api/translate` body `{ texts: string[], target: string }` → `200 { translations: string[], sources: string[] }`; `400` on bad body/limits/unknown target; `429` over rate; `503 { error: 'Translation not configured' }` with no key. `/health` adds `translateProvider: 'google' | 'openai' | null`.

- [ ] **Step 1: Write the failing tests** (`node:test`, `assert/strict`), with a fake provider that upper-cases text outside notranslate spans and reports `source: 'uz'`:

```js
test('protect round-trips numbers inside sentences', () => {
  const s = 'Narx: $3 200, tel +998 90 123 45 67, 20 t, 20.12.2026 14:05, FTL';
  const { masked, tokens } = protect(s);
  for (const t of ['$3 200', '+998 90 123 45 67', '20 t', '20.12.2026', '14:05', 'FTL']) assert.ok(tokens.includes(t), t);
  assert.equal(unprotect(masked, tokens), s);
});
test('needsTranslation', () => {
  assert.equal(needsTranslation('$1 400'), false);
  assert.equal(needsTranslation('20 t · 12 m³'), false);
  assert.equal(needsTranslation('Bron qilish'), true);
});
test('service skips, caches and keeps order', async () => { /* calls: ['Bron qilish','$5','Bron qilish'] → provider called once with 1 item; result order matches input; second translate() call → provider not called */ });
test('glossary wins over the provider', async () => {
  // service with fake provider: translate(['Tent · 20 t'], 'ru') → 'Тент · 20 t'
});
test('unprotect decodes entities and drops stray tags', () => {
  assert.equal(unprotect('Tom &amp; Jerry <b>ok</b>', []), 'Tom & Jerry ok');
});
test('route validates input', async () => { /* start server on a free port with the fake service: texts not array → 400; 51 strings → 400; target 'xx' → 400; good body → 200 and translations.length === texts.length */ });
```

- [ ] **Step 2: Run** `cd backend && npm test` — Expected: FAIL, cannot find `./protect.mjs`.
- [ ] **Step 3: Implement** the four modules and the route. Allowed targets: `uz ru tg en kk ky tk tr az`. Route rate limit is its own counter (120/min), separate from the assistant's. `server.mjs` must be importable without listening (export `createAppServer(deps)`; listen only when run directly) so the route test can start it.
- [ ] **Step 4: Run** `cd backend && npm test` — Expected: all PASS. `node src/server.mjs` then `curl -s localhost:3001/health` shows `translateProvider`.
- [ ] **Step 5: Commit** — `git add backend && git commit -m "Add translation endpoint with protected numbers and cache"`

---

### Task 2: Translation engine, languages and Cyrillic

**Files:**
- Create: `mobile/src/i18n/engine.ts`, `mobile/src/i18n/cyrillic.ts`, `mobile/src/i18n/languages.ts`, `mobile/src/i18n/engine.test.ts`, `mobile/src/i18n/cyrillic.test.ts`
- Modify: `mobile/src/shared/core.ts` (`Language` union, `languageOptions`, session validator uses `isLanguage`), `mobile/App.tsx` (restore uses `isLanguage`), `mobile/package.json` (`"test": "tsx --test src/domain/*.test.ts src/i18n/*.test.ts"`)

**Interfaces:**
- Produces:
  - `type Language = 'uz-Latn' | 'uz-Cyrl' | 'ru' | 'tj' | 'en' | 'kk' | 'ky' | 'tk' | 'tr' | 'az'` (in core.ts); `isLanguage(v: unknown): v is Language` and `translateTarget(l: Language): string` in `languages.ts`.
  - `latinToCyrillic(text: string): string` — Uzbek rules: `o‘/o'/oʻ→ў`, `g‘→ғ`, `sh→ш`, `ch→ч`, `ng→нг`, `yo→ё`, `yu→ю`, `ya→я`, `ye→е`, word-initial `e→э`, `’/ʼ→ъ`, rest letter-by-letter, case kept; text inside protected tokens and Latin-only codes (`FTL`, `SMS`…) untouched.
  - `toScript(text: string, script: 'latin' | 'cyrillic', language: Language): string` in `cyrillic.ts` — Uzbek rules for `uz-*`, Russian↔Latin (`Алишер` ↔ `Alisher`, `Шахзод` ↔ `Shahzod`) otherwise; `scriptOf(language): 'latin' | 'cyrillic'` (`ru kk ky tj uz-Cyrl` → cyrillic).
  - `deviceLanguage(): Language | null` in `languages.ts` — from `Intl.DateTimeFormat().resolvedOptions().locale` (web: `navigator.language`); `uz-Cyrl…` → `uz-Cyrl`, `uz…` → `uz-Latn`, `tg` → `tj`, other supported codes as is; unsupported → null. `App.tsx` uses it when no language is saved yet.
  - `class TranslationEngine` — `constructor(opts: { target: string; fetchBatch: (texts: string[], target: string) => Promise<string[]>; initial?: Record<string, string>; persist?: (cache: Record<string, string>) => void; postProcess?: (s: string) => string; windowMs?: number /* 40 */; maxBatch?: number /* 50 */ })`; `peek(text: string): string | undefined`; `request(text: string): Promise<string>`; `subscribe(listener: () => void): () => void`; `setTarget(target: string, initial?: Record<string, string>): void`.
  - Rules: text with no letters resolves to itself without a fetch; requests within `windowMs` go out as one batch of unique strings (split at `maxBatch`); a failed batch resolves every waiter with the original and does **not** cache, so the next `request` tries again (no more than once per 30 s per string); results arriving after `setTarget` for the old target are dropped.

- [ ] **Step 1: Write the failing tests:**

```ts
test('batches and dedupes within a batch and across cache', async () => { /* request('A'), request('B'), request('A') in one tick → fetchBatch called once with ['A','B']; later request('A') → no new call, resolves translated */ });
test('no letters → no fetch', async () => { /* request('$1 400') === '$1 400'; fetchBatch not called */ });
test('failed batch resolves to the original and is retried later', async () => { /* fetchBatch rejects → request('A') === 'A'; peek('A') === undefined; after 30 s (fake timers / injected clock) request('A') calls fetchBatch again */ });
test('results for an old target are ignored', async () => { /* slow fetch for 'kk'; setTarget('ru') before it resolves → peek('A') === undefined */ });
test('postProcess runs on results', async () => { /* postProcess = latinToCyrillic → request('salom') with fetch echoing input === 'салом' */ });
test('latinToCyrillic', () => {
  assert.equal(latinToCyrillic('O‘zbekiston, shahar, choy, yangi, ertaga'), 'Ўзбекистон, шаҳар, чой, янги, эртага');
  assert.equal(latinToCyrillic('FTL · 20 t'), 'FTL · 20 t');
});
test('toScript keeps names readable', () => {
  assert.equal(toScript('Alisher', 'cyrillic', 'ru'), 'Алишер');
  assert.equal(toScript('Шахзод', 'latin', 'uz-Latn'), 'Shahzod');
});
test('isLanguage / translateTarget', () => { /* 'kk' true, 'xx' false; translateTarget('tj') === 'tg'; translateTarget('uz-Cyrl') === 'uz' */ });
```
(`h` → `ҳ` in Uzbek Cyrillic; `x` → `х`.)

- [ ] **Step 2: Run** `cd mobile && npm test` — Expected: FAIL, cannot find `./engine`.
- [ ] **Step 3: Implement** the three files; extend `languageOptions` with the labels from Global Constraints in that order.
- [ ] **Step 4: Run** `npm test && npx tsc --noEmit` — Expected: PASS, exit 0.
- [ ] **Step 5: Commit** — `git add mobile/src/i18n mobile/src/shared/core.ts mobile/App.tsx mobile/package.json && git commit -m "Add translation engine, more languages and Uzbek Cyrillic"`

---

### Task 3: Provider and drop-in components

**Files:**
- Create: `mobile/src/i18n/TranslatorProvider.tsx`, `mobile/src/i18n/components.tsx`, `mobile/src/i18n/index.ts`
- Modify: `mobile/App.tsx` (wrap the whole tree in `<TranslatorProvider language={language}>`)

**Interfaces:**
- Consumes: `TranslationEngine`, `translateTarget`, `latinToCyrillic`, `Language` (Task 2); `/api/translate` (Task 1).
- Produces (all re-exported from `src/i18n/index.ts`):
  - `TranslatorProvider({ language, children })` — one engine per app; on language change calls `setTarget` with the cache loaded from AsyncStorage `kovex.translations.<target>` (debounced save, keep newest 5 000 entries); `postProcess = latinToCyrillic` only for `uz-Cyrl`.
  - `useTranslated(text: string | undefined): string | undefined` — returns `peek(text) ?? text`, requests, re-renders on arrival.
  - `translateNow(text: string, timeoutMs = 1500): Promise<string>` and `peekTranslation(text: string): string` (sync, original when unknown) — module-level, for imperative code.
  - `Text` extra optional props (no visual effect): `translate?: 'auto' | 'name' | 'none'` (`name` → `toScript` only; `none` → as is) and `lang?: Language` (content language; equal to the reader's → no request).
  - `Text`, `TextInput`, `Pressable` — same props, refs and render as React Native's; `Text` translates every string child separately (nested elements untouched, so their styles stay) and `accessibilityLabel`; `TextInput` translates `placeholder` and `accessibilityLabel`; `Pressable` translates `accessibilityLabel`.
  - `Alert.alert(title, message?, buttons?, options?)` — same signature as React Native's; translates title, message and button texts with `translateNow` (≤ 1.5 s, then original), then calls React Native's `Alert.alert`.

- [ ] **Step 1: Browser checks first** (Playwright with `page.route('**/api/translate', …)` answering `[kk] <text>` for every item and recording requests):
  - 3a: wrap only `App.tsx`'s language screen title in the new `Text`; choose Қазақша → title shows `[kk] …`. Expected now: FAIL (component doesn't exist).
- [ ] **Step 2: Implement** the three files and wrap `App.tsx`.
- [ ] **Step 3: Browser checks:**
  - 3a: as above → PASS.
  - 3b: a load card rendered with the new `Text` (temporarily switch `LoadMarket.tsx` imports) → route/cargo/details translated, `$3 200` and `20 t` exact, bold nested parts still bold (compare computed `font-weight`).
  - 3c: route returns 503 → original text everywhere, no console errors, ≤ 1 request per string per 30 s.
  - 3d: reload with the fake route disabled → text comes from the on-device cache (translated, no request).
- [ ] **Step 4: Run** `npm test && npx tsc --noEmit && npx expo lint` — clean.
- [ ] **Step 5: Commit** — `git add mobile/src/i18n mobile/App.tsx && git commit -m "Add translator provider and drop-in Text, TextInput, Pressable, Alert"`

---

### Task 4: Switch the whole app to the translating components

**Files:**
- Create: `mobile/scripts/use-i18n-components.mjs` (one-off codemod, kept for future files)
- Modify: every `.ts/.tsx` under `mobile/src` and `mobile/App.tsx` that imports `Text`, `TextInput`, `Pressable` or `Alert` from `'react-native'` (≈ 36 files), except `mobile/src/i18n/*`

**Interfaces:**
- Consumes: `Text`, `TextInput`, `Pressable`, `Alert`, `peekTranslation` from `src/i18n` (Task 3).

- [ ] **Step 1: Check that fails now:** `grep -rlE "import \{[^}]*\b(Text|TextInput|Pressable|Alert)\b[^}]*\} from 'react-native'" mobile/src mobile/App.tsx | grep -v src/i18n` — Expected: ~36 files listed.
- [ ] **Step 2: Write and run the codemod:** move those four names out of the `react-native` import into an import from the correct relative path to `src/i18n` (keep `type` imports and other names where they are). Wrap `window.confirm(x)` arguments as `window.confirm(peekTranslation(x))`.
- [ ] **Step 3: Verify:** the grep from Step 1 prints nothing; `npm test && npx tsc --noEmit && npx expo lint` clean.
- [ ] **Step 4: Browser tour** (fake route as in Task 3, target Қазақша, driver and shipper): home, load list, a load card, create-load steps, wallet, profile, SOS sheet, chat — every visible string is `[kk] …` or contains no letters; prices, phones, tonnes unchanged; screenshots match the Uzbek layout apart from text. Then target O‘zbekcha with a fake that returns input unchanged → screens identical to before the change.
- [ ] **Step 5: Commit** — `git add mobile && git commit -m "Route every screen's text through the translator"`

---

### Task 5: Names, addresses and content language

**Files:** Create `mobile/src/i18n/localAddress.ts`, `mobile/src/i18n/localAddress.test.ts`; Modify `mobile/src/shared/core.ts` (`lang?: Language` on `PostedLoad`, `BookingRequest`, `DealMessage` in `src/shared/contact.ts`; set from the author's language when created), `mobile/src/shared/ui.tsx` (`RouteStops`), `mobile/src/components/ContactCard.tsx`, `mobile/src/components/DealChat.tsx`, load cards in `LoadMarket.tsx`, `DriverHome.tsx`, `ShipperLoads.tsx`, `GoHome.tsx`.

**Interfaces — Produces:** `useLocalAddress(point: LocationPoint | undefined, fallback: string | undefined): string | undefined` — reverse-geocodes `point` with Nominatim `accept-language=<target>` (reuse the request code in `src/utils/localityAddress.ts`), caches per point+target in AsyncStorage `kovex.addressCache`, max 1 request/s; until then, and without a point, returns `toScript(fallback)`.

- [ ] **Step 1: Failing tests** — `localAddress` cache key and fallback (`'Juma shahri'` with no point and target `ru` → `'Жума шахри'`, never a word translation); throttle allows 1 request per second.
- [ ] **Step 2: Implement**; mark people/company names `translate="name"`, addresses via `useLocalAddress`, load/chat text with `lang`.
- [ ] **Step 3: Browser check** — Русский: the Samarqand → Moskva card shows addresses from the (faked) geocoder in Russian, the owner name in Cyrillic, prices unchanged; a load posted in Russian shows no `/api/translate` request for its text when the reader is Russian.
- [ ] **Step 4: Commit** — `git commit -m "Keep names and addresses out of machine translation"`

### Task 6: Voice and assistant in the chosen language

**Files:** Modify `mobile/src/components/navVoice.ts`, `mobile/src/components/NavigatorScreen.tsx`, `mobile/src/assistant/AssistantChat.tsx`, `mobile/src/assistant/localKnowledge.ts` (`AssistantLanguage` = `Language`), `backend/src/server.mjs` + `backend/src/assistants/common.mjs` (reply in the language named by the request).

- [ ] **Step 1: Failing test** (backend `node:test`): the assistant system prompt for `language: 'kk'` contains "Reply in Kazakh".
- [ ] **Step 2: Implement** — `navVoice.speak` passes text through `translateNow` and uses speech tags `kk-KZ ky-KG tk-TM tr-TR az-AZ` (+ existing); the assistant sends `language` and its fixed texts go through `Text`.
- [ ] **Step 3: Browser check** — Қазақша: navigator stage prompt text given to `Speech.speak` (stub) is the `[kk]` translation with `language: 'kk-KZ'`.
- [ ] **Step 4: Commit** — `git commit -m "Speak and answer in the chosen language"`

### Task 7: Bundled interface packs

**Files:** Create `mobile/scripts/build-translation-packs.mjs`, `mobile/src/i18n/packs/index.ts` (+ one JSON per target, generated); Modify `TranslatorProvider.tsx` (pack is the engine's `initial` cache, then the device cache on top).

- [ ] **Step 1: Failing test** — engine created with a pack never calls `fetchBatch` for a string in the pack.
- [ ] **Step 2: Implement the script** — uses the TypeScript compiler API to collect string literals with letters from JSX text, `placeholder`/`accessibilityLabel`/`title` attributes, `Alert.alert` arguments and `{ uz, ru, en }`-style copy objects under `mobile/src` and `App.tsx`; sends them through `POST /api/translate` for every target in batches; writes `packs/<target>.json`. Run with `API_URL=… node scripts/build-translation-packs.mjs`. Without a running backend with a key it exits with a clear message and leaves packs empty (`{}`), which is valid.
- [ ] **Step 3: Run** `npm test` — PASS; with the fake route, a pack built from it makes the language switch show no `/api/translate` call for static strings.
- [ ] **Step 4: Commit** — `git commit -m "Bundle interface translations so a language switch is instant"`

## After the last task

- With a real key in `backend/.env` (`GOOGLE_TRANSLATE_API_KEY=…` or `OPENAI_API_KEY=…`), run backend + app, switch to Русский and Қазақша, and read the home, a load card and the SOS sheet for sense. Note any term that reads badly; fixed wording can be added later as a small glossary on the backend.
