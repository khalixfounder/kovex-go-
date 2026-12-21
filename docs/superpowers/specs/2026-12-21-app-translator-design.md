# App-wide translator — design

Date: 2026-12-21 · Status: approved in conversation · Size: project

## Why

KoveX Go serves drivers, shippers and companies across Uzbekistan, Kazakhstan, Russia and
Tajikistan. Today about 225 interface strings and several whole screens exist only in
Uzbek, and loads, addresses and chat messages show in whatever language their author used.
The owner wants the app to behave like Google Translate on a web page: the user picks a
language and **everything** they read appears in it — interface, load cards, addresses,
text other people typed, chat — including loads written in another language.

## Goals

- Every piece of text a user reads is shown in their chosen language.
- The language list grows beyond the current five to any language Google Translate supports
  that matters in the region (at least: O‘zbekcha (lotin), Ўзбекча (кирилл), Русский, Тоҷикӣ,
  English, Қазақша, Кыргызча, Türkmençe, Türkçe, Azərbaycan).
- Text written in another language (a load posted in Russian, a chat message in Kazakh)
  is translated for the reader.
- Prices, phone numbers, tonnes, dates and codes (FTL, LTL, ADR, CMR, plate numbers) are
  never changed by translation.

## Premium additions (approved: "bularni ham qo‘sh")

8. **Instant switch, no flicker.** The app's own interface strings are translated once per
   language ahead of time into bundled translation packs, so switching language is
   immediate, offline and free; only people's content (loads, chat) is translated online.
   Strings built at runtime ("3 ta mashina") still go online the first time.
9. **Logistics glossary.** Fixed per-language terms (body types, "Bron", "Refrijerator",
   "Bort", "Tent" → «Тент», never «палатка») in one file on the backend, applied to every
   translation.
10. **Names and addresses are not machine-translated.** People's and company names only
    change script (Alisher ↔ Алишер). Addresses come from the map service by coordinates
    in the reader's language ("Juma shahri" must never become «город Пятница»); without
    coordinates they only change script.
11. **Voice in the same language.** Navigator voice prompts and the AI assistant speak and
    answer in the chosen language, including the new ones.
12. **First launch follows the phone's language** when it is one of the supported ones;
    the user can change it any time.
13. **Content remembers its language.** Loads and chat messages store the language they
    were written in; text already in the reader's language is never sent for translation.

## Non-goals

- Changing any layout, colour, spacing or component. The owner's words: "faqat til
  almashadigan bo‘lsin, dizayn hamma narsa qolaveradi" — only the language changes.
- Labels drawn inside map tiles (OpenStreetMap images), photos, voice messages.
- Text the user is typing (input values) — only what they read is translated.

## Anti-goals

- A wrong number or price because of translation.
- New buttons or badges ("Asl matn", "Tarjima qilingan") — none; the screen looks exactly as
  it does now, only in another language.
- The app waiting on the network to show a screen: the original text shows at once and is
  replaced by the translation when it arrives; with no network the original stays.
- The translation API key inside the app bundle.

## How it works

1. **Language choice.** Profile → Til (and the first sign-in screen) list the languages
   above. The choice is stored like today's language.
2. **One translator for all text.** The app's own `Text`, `TextInput` (placeholder),
   `Pressable` (accessibility label) and `Alert` go through one translation layer, so every
   existing and future screen is covered without per-screen work. Components keep rendering
   exactly the strings they render today; the layer translates them.
3. **Translation service.** The app asks the KoveX backend (`POST /api/translate`), never
   Google directly. The backend calls **Google Cloud Translation** with a key kept in the
   server's environment. If no Google key is set, it uses the OpenAI key the backend
   already has, so it works today.
4. **Same language is skipped.** The service detects the source language; text already in
   the target language comes back unchanged and is remembered as such.
5. **Caching.** Every translation is stored on the phone (per target language) and on the
   server, so a string is paid for once and later shows instantly and offline.
6. **Protected parts.** Numbers, money, phone numbers, dates and the codes above are wrapped
   so the translator leaves them untouched; strings that are only numbers or symbols are
   never sent.
7. **Uzbek Cyrillic.** Google translates to Uzbek in Latin script; for Ўзбекча the result is
   transliterated to Cyrillic on the phone.

## Approaches considered

1. **Lug‘at (dictionary) for the app's own strings + machine translation for typed text.**
   Exact and free for fixed text, but only five languages for the interface and a large
   manual translation job. The owner rejected it: "Google Translate kabi hammasini".
2. **One machine-translation layer for everything (chosen).** Covers every screen and any
   language with no per-screen work; cost is controlled by caching.
3. **On-device translators (Apple / Google ML Kit).** Weak or missing Uzbek and Tajik,
   no web support — dropped.

## Decided in conversation

- Everything is translated into the user's language, including loads entered in another
  language. — owner
- Use Google Translate. — owner
- Only the language changes; the design stays exactly as it is. — owner

## Builder's calls

- Google key lives on the backend (`GOOGLE_TRANSLATE_API_KEY`); OpenAI fallback when unset. — my call
- Strings already hand-translated in the code are left as they are; the translator sees
  they are already in the target language and returns them unchanged. — my call
- Original text first, translation swapped in when ready (no spinners, no layout change). — my call
- Language list as in Goals; more can be added by code without other changes. — my call

## Left to the builder

- Batching window and batch size for requests; cache size limits and eviction.
- How protected parts are wrapped for each provider.
- How languages beyond the current five map to the existing `language === 'ru' …` branches
  (the untranslated branch is fine: the translator converts it).
