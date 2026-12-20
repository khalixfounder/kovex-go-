# Driver SOS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A hold-to-trigger red SOS button for drivers that offers a 112/102/103 call and a prefilled location message to 1–3 trusted contacts, and records every SOS — with no server.

**Architecture:** Pure logic (phone normalising, contact rules, message text, SMS/maps links, record shapes) lives in `src/domain/sos.ts` and is unit-tested with Node's test runner through `tsx`. One hook, `useSos`, owns device storage (per driver phone) and the location lookup, and keeps every mounted copy in sync. UI is three components: the contacts + history section for Profile, and `SosButton`, which owns the hold gesture and the SOS sheet; it is mounted on the driver home (via `DriverOverlays`) and inside the navigator modal.

**Tech Stack:** Expo SDK 54, React Native 0.81 + react-native-web, AsyncStorage, expo-location, `Linking`; tests: `node:test` + `tsx`.

**Spec:** `docs/superpowers/specs/2026-12-20-driver-sos-design.md`

## Global Constraints

- No new native modules. Calls via `Linking.openURL('tel:…')`, messages via `sms:` / `https://wa.me/` links, location via `expo-location` (native) and `navigator.geolocation` (web).
- Driver role only.
- Hold length 3 s (`SOS_HOLD_MS = 3000`); releasing early cancels; a single tap never calls or messages anyone.
- Emergency numbers: 112 primary; 102 police, 103 ambulance.
- Up to 3 trusted contacts (`MAX_SOS_CONTACTS = 3`); phones stored as digits with country code, `998` default.
- Reason optional; default reason "Favqulodda holat" / "Экстренная ситуация" / "Emergency".
- An SOS is recorded the moment the hold completes; location is patched in when it arrives; never block on location (8 s timeout).
- Storage keys: `kovex.sosContacts.<phoneKey>`, `kovex.sosLog.<phoneKey>`; log capped at the newest 50 events.
- All copy in uz / ru / en (`lang` resolved like other screens: `ru`/`tj` → ru, `en` → en, else uz).
- Colours from `src/shared/theme.ts`: SOS red `colors.danger` (#DC2626) with white text.
- Before declaring done: `npm test`, `npx tsc --noEmit`, `npx expo lint` (no new warnings).

## Review Focus

1. A quick tap or a pocket press on SOS → nothing is called, messaged or recorded; a hint "3 soniya bosib turing" shows. (Task 3, browser check 3a.)
2. Location permission denied or GPS never answers → the sheet still opens instantly, 112 works, the message says the location is unknown, and "aniqlanmoqda…" stops after 8 s. (Task 1 test `message without position`; Task 3 browser check 3d.)
3. No trusted contacts yet → the message button becomes "Yaqinlarni qo'shish" and opens Profile; 112 still works. (Task 3, browser check 3c.)
4. Messy phone input ("90 123-45-67", "+7 701 123 4567", "12345"), a duplicate, or a 4th contact → normalised, or refused with a clear message. (Task 1 tests `normalizePhone`, `addContact`.)
5. SOS pressed while the navigator is open → the sheet shows above the navigator and closing it returns to the navigator. (Task 3, browser check 3e.)

---

### Task 1: SOS domain logic + test runner

**Files:**
- Create: `mobile/src/domain/sos.ts`
- Create: `mobile/src/domain/sos.test.ts`
- Modify: `mobile/package.json` (devDependency `tsx`, script `"test": "tsx --test src/domain/*.test.ts"`)

**Interfaces:**
- Produces (all exported from `src/domain/sos.ts`, no React Native imports):
  - `type SosLang = 'uz' | 'ru' | 'en'`
  - `type SosReason = 'emergency' | 'crash' | 'breakdown' | 'attack' | 'medical'`
  - `type SosContact = { name: string; phone: string }` (phone = digits)
  - `type SosPosition = { latitude: number; longitude: number; accuracy: number | null }`
  - `type SosEvent = { id: string; at: string; reason: SosReason; position: SosPosition | null; tripId?: string; tripRoute?: string }`
  - `SOS_HOLD_MS = 3000`, `MAX_SOS_CONTACTS = 3`, `SOS_LOG_LIMIT = 50`, `EMERGENCY_NUMBERS = { general: '112', police: '102', ambulance: '103' } as const`
  - `SOS_REASONS: SosReason[]` (order: emergency, crash, breakdown, attack, medical) and `sosReasonLabel(reason: SosReason, lang: SosLang): string`
  - `normalizePhone(input: string): string | null`
  - `addContact(list: SosContact[], contact: { name: string; phone: string }): { ok: true; list: SosContact[] } | { ok: false; error: 'name' | 'phone' | 'duplicate' | 'full' }`
  - `removeContact(list: SosContact[], phone: string): SosContact[]`
  - `mapsLink(p: SosPosition): string` → `https://maps.google.com/?q=<lat>,<lng>` with 6 decimals
  - `buildSosMessage(input: { name: string; reason: SosReason; lang: SosLang; position: SosPosition | null; tripRoute?: string; at: Date }): string`
  - `smsUrl(phones: string[], body: string, platform: 'ios' | 'android' | 'web'): string`
  - `appendEvent(log: SosEvent[], event: SosEvent): SosEvent[]` (newest first, capped at `SOS_LOG_LIMIT`)
  - `isSosContact(v: unknown): v is SosContact`, `isSosEvent(v: unknown): v is SosEvent`
  - `sosContactsKey(phoneKey: string): string`, `sosLogKey(phoneKey: string): string`

- [ ] **Step 1: Add the test runner**

Run in `mobile/`: `npx expo install tsx -- --save-dev`, then add `"test": "tsx --test src/domain/*.test.ts"` to `scripts`.

- [ ] **Step 2: Write the failing tests** in `mobile/src/domain/sos.test.ts` (`import { test } from 'node:test'; import assert from 'node:assert/strict';`)

```ts
test('normalizePhone', () => {
  assert.equal(normalizePhone('90 123-45-67'), '998901234567');
  assert.equal(normalizePhone('+998 90 123 45 67'), '998901234567');
  assert.equal(normalizePhone('998901234567'), '998901234567');
  assert.equal(normalizePhone('+7 701 123 4567'), '77011234567');
  assert.equal(normalizePhone('12345'), null);
  assert.equal(normalizePhone(''), null);
});

test('addContact', () => {
  const one = addContact([], { name: ' Onam ', phone: '90 123 45 67' });
  assert.deepEqual(one, { ok: true, list: [{ name: 'Onam', phone: '998901234567' }] });
  const list = (one as { list: SosContact[] }).list;
  assert.deepEqual(addContact(list, { name: '', phone: '911111111' }), { ok: false, error: 'name' });
  assert.deepEqual(addContact(list, { name: 'X', phone: '123' }), { ok: false, error: 'phone' });
  assert.deepEqual(addContact(list, { name: 'Ukam', phone: '+998901234567' }), { ok: false, error: 'duplicate' });
  const full = [{ name: 'A', phone: '998900000001' }, { name: 'B', phone: '998900000002' }, { name: 'C', phone: '998900000003' }];
  assert.deepEqual(addContact(full, { name: 'D', phone: '998900000004' }), { ok: false, error: 'full' });
  assert.deepEqual(removeContact(full, '998900000002').map((c) => c.name), ['A', 'C']);
});

test('message with position and trip', () => {
  const text = buildSosMessage({ name: 'Alisher', reason: 'crash', lang: 'uz', position: { latitude: 41.311081, longitude: 69.240562, accuracy: 12 }, tripRoute: 'Toshkent → Almati', at: new Date(2026, 11, 20, 14, 5) });
  assert.equal(text, 'SOS! Alisher yordam kerak. Avariya. Joylashuv: https://maps.google.com/?q=41.311081,69.240562. Reys: Toshkent → Almati. Vaqt: 20.12.2026 14:05');
});

test('message without position', () => {
  const text = buildSosMessage({ name: 'Alisher', reason: 'emergency', lang: 'uz', position: null, at: new Date(2026, 11, 20, 14, 5) });
  assert.equal(text, 'SOS! Alisher yordam kerak. Favqulodda holat. Joylashuv: aniqlanmadi. Vaqt: 20.12.2026 14:05');
  assert.match(buildSosMessage({ name: 'A', reason: 'medical', lang: 'ru', position: null, at: new Date() }), /^SOS! A нужна помощь\. Нужна медицинская помощь\. Местоположение: не определено\./);
});

test('smsUrl', () => {
  assert.equal(smsUrl(['998901234567', '77011234567'], 'a b', 'ios'), 'sms:+998901234567,+77011234567&body=a%20b');
  assert.equal(smsUrl(['998901234567'], 'a b', 'android'), 'sms:+998901234567?body=a%20b');
  assert.equal(smsUrl(['998901234567'], 'a b', 'web'), 'sms:+998901234567?body=a%20b');
});

test('appendEvent keeps newest 50, newest first', () => {
  const ev = (i: number): SosEvent => ({ id: String(i), at: new Date(2026, 0, 1, 0, i).toISOString(), reason: 'emergency', position: null });
  let log: SosEvent[] = [];
  for (let i = 0; i < 55; i += 1) log = appendEvent(log, ev(i));
  assert.equal(log.length, 50);
  assert.equal(log[0].id, '54');
  assert.equal(log[49].id, '5');
});

test('validators', () => {
  assert.equal(isSosContact({ name: 'A', phone: '998901234567' }), true);
  assert.equal(isSosContact({ name: 'A' }), false);
  assert.equal(isSosEvent({ id: '1', at: 'x', reason: 'crash', position: null }), true);
  assert.equal(isSosEvent({ id: '1', at: 'x', reason: 'party', position: null }), false);
});
```

- [ ] **Step 3: Run to verify they fail**

Run: `cd mobile && npm test` — Expected: FAIL, `Cannot find module './sos'`.

- [ ] **Step 4: Implement `src/domain/sos.ts`** to the Interfaces above.

Exact copy the tests and spec fix:
- Reason labels — uz: Favqulodda holat · Avariya · Mashina buzildi · Hujum / talonchilik · Tibbiy yordam; ru: Экстренная ситуация · Авария · Поломка машины · Нападение / грабёж · Нужна медицинская помощь; en: Emergency · Crash · Vehicle breakdown · Attack / robbery · Medical help.
- Message — uz: `SOS! {name} yordam kerak. {reason}. Joylashuv: {link|aniqlanmadi}.[ Reys: {route}.] Vaqt: {dd.mm.yyyy hh:mm}`; ru: `SOS! {name} нужна помощь. {reason}. Местоположение: {link|не определено}.[ Рейс: {route}.] Время: …`; en: `SOS! {name} needs help. {reason}. Location: {link|unknown}.[ Trip: {route}.] Time: …`. Time is local.
- `normalizePhone`: keep digits; 9 digits → prefix `998`; 12 digits starting `998` → as is; 11 digits starting `7` → as is; any other 10–15 digits → as is; otherwise `null`.

- [ ] **Step 5: Run tests** — `npm test` → all PASS. Then `npx tsc --noEmit` → exit 0.

- [ ] **Step 6: Commit** — `git add mobile/package.json mobile/package-lock.json mobile/src/domain/sos.ts mobile/src/domain/sos.test.ts && git commit -m "Add SOS domain logic with tests"`

---

### Task 2: Storage hook + "SOS kontaktlari" in Profile + home nudge

**Files:**
- Create: `mobile/src/components/useSos.ts`
- Create: `mobile/src/components/SosContacts.tsx`
- Modify: `mobile/src/roles/shared/ProfileScreen.tsx` (render `<SosContacts>` for `role === 'driver'`, just above `<ProfileDocuments>`)
- Modify: `mobile/src/roles/driver/DriverHome.tsx` (nudge card)

**Interfaces:**
- Consumes: everything from Task 1.
- Produces:
  - `useSos(phoneKey: string): { contacts: SosContact[]; log: SosEvent[]; ready: boolean; addContact(c: { name: string; phone: string }): { ok: true } | { ok: false; error: 'name' | 'phone' | 'duplicate' | 'full' }; removeContact(phone: string): void; record(e: Omit<SosEvent, 'id' | 'at'>): SosEvent; updateEvent(id: string, patch: Partial<Pick<SosEvent, 'reason' | 'position'>>): void; locate(): Promise<SosPosition | null> }`
  - `SosContacts({ phoneKey, language }: { phoneKey: string; language: string })` — default export.

- [ ] **Step 1: Implement `useSos`**

Loads both keys on mount (validate with `isSosContact` / `isSosEvent`, bad data → `[]`); every write saves to AsyncStorage and notifies a module-level listener set so every mounted `useSos(phoneKey)` with the same key updates. `locate()`: web → `navigator.geolocation.getCurrentPosition` (`maximumAge: 60000, timeout: 8000`); native → `Location.requestForegroundPermissionsAsync`, then `getLastKnownPositionAsync`, then `getCurrentPositionAsync`, the whole thing raced against an 8 s timeout; any failure → `null`. `record` builds `id` from `Date.now()` + random suffix and `at` = now, uses `appendEvent`.

- [ ] **Step 2: Implement `SosContacts`** — section title "SOS kontaktlari" / "SOS-контакты" / "SOS contacts"; one-line explainer "SOS bosilganda shu odamlarga joylashuvingiz yuboriladi"; list of contacts (name, `formatPhone` from `src/shared/contact.ts`, remove button with confirm); add form (name + phone + "Qo'shish") hidden when 3 contacts; error text per `error`: name → "Ismni yozing", phone → "Telefon raqami noto'g'ri", duplicate → "Bu raqam allaqachon bor", full → "Ko'pi bilan 3 ta kontakt"; below, "SOS tarixi": newest first, each row `time · reason label · "Xaritada" link (mapsLink, opens with Linking) or "joylashuvsiz" · tripRoute`; empty state "Hali SOS bosilmagan".

- [ ] **Step 3: Nudge on driver home** — in `DriverHome`, when `useSos(phoneKey).ready && contacts.length === 0`, show a card above "Faol reyslar": shield icon, "SOS uchun yaqinlaringizni qo'shing", "Qo'shish" → `onTabChange('profile')`.

- [ ] **Step 4: Verify** — `npx tsc --noEmit` exit 0; `npx expo lint` no new warnings. In the browser (`npx expo start --web`, log in as a driver): nudge visible → tap → Profile shows the section → add "Onam / 90 123 45 67" → shown as `+998 90 123 45 67`; adding the same number → "Bu raqam allaqachon bor"; add two more → form hides; reload → contacts still there; back on home → nudge gone.

- [ ] **Step 5: Commit** — `git add mobile/src/components/useSos.ts mobile/src/components/SosContacts.tsx mobile/src/roles/shared/ProfileScreen.tsx mobile/src/roles/driver/DriverHome.tsx && git commit -m "Add SOS contacts, history and home nudge"`

---

### Task 3: SOS button + SOS sheet on home and in the navigator

**Files:**
- Create: `mobile/src/components/SosButton.tsx`
- Modify: `mobile/src/roles/driver/DriverOverlays.tsx` (floating button for drivers while the navigator is closed)
- Modify: `mobile/src/components/NavigatorScreen.tsx` (button in `sideButtons`, first in the column)

**Interfaces:**
- Consumes: `useSos` (Task 2); `buildSosMessage`, `smsUrl`, `EMERGENCY_NUMBERS`, `SOS_HOLD_MS`, `SOS_REASONS`, `sosReasonLabel` (Task 1); `openWhatsApp` from `src/shared/contact.ts`.
- Produces: `SosButton(props: { me: { phone: string; name: string }; language: string; trip?: { id: string; route: string }; variant: 'floating' | 'round'; onEditContacts: () => void })` — default export. `floating`: 64 px red circle, bottom-right above the tab bar; `round`: 48 px, same as the navigator's `roundButton`.

- [ ] **Step 1: Hold gesture** — `onPressIn` starts an `Animated` ring fill over `SOS_HOLD_MS` and a 3·2·1 label; `onPressOut` before completion cancels and shows "3 soniya bosib turing" / "Удерживайте 3 секунды" / "Hold for 3 seconds" for 2 s; on completion: `record({ reason: 'emergency', position: null, tripId, tripRoute })`, open the sheet, start `locate()` and on success `updateEvent(id, { position })`. Accessibility label "SOS — 3 soniya bosib turing".

- [ ] **Step 2: Sheet** — `Modal` (works above the navigator modal), red header "SOS". Body in this order: big "112 ga qo'ng'iroq" (`tel:112`); a row with "102 Politsiya" and "103 Tez yordam"; big "Yaqinlarimga xabar" → `smsUrl(contacts.map(c => c.phone), buildSosMessage(...), Platform.OS)` or, with no contacts, "Yaqinlarni qo'shish" → close sheet + `onEditContacts()`; under it one small WhatsApp button per contact (`openWhatsApp(phone, message)`); reason chips (`SOS_REASONS` minus `emergency`), tapping one selects it and `updateEvent(id, { reason })`; location line "Joylashuvingiz: 41.31, 69.28 (±12 m)" / "Joylashuv aniqlanmoqda…" / after the 8 s timeout "Joylashuv aniqlanmadi"; "Men xavfsizman" closes. ru/en copy follows the spec.

- [ ] **Step 3: Mount** — `DriverOverlays`: `{role === 'driver' && !navigatorOpen && <SosButton variant="floating" me={{ phone: phoneKey, name: fullName }} language={language} trip={activeTripBooking ? { id: activeTripBooking.id, route: activeTripBooking.route } : undefined} onEditContacts={() => onTabChange('profile')} />}` (add `onTabChange` to the destructured `useHome()`). `NavigatorScreen`: `variant="round"`, `me`, `trip={{ id: trip.id, route: \`${trip.from} → ${trip.to}\` }}`, `onEditContacts={onClose}`.

- [ ] **Step 4: Verify in the browser** (stub `window.open` to record URLs instead of leaving the page)
  - 3a: click SOS (no hold) → hint shows, no sheet, SOS history still empty.
  - 3b: hold 3.2 s → sheet opens; "112 ga qo'ng'iroq" → `tel:112`; with contacts, "Yaqinlarimga xabar" → `sms:+998…?body=` whose decoded body starts `SOS! `; pick "Avariya" → body contains "Avariya"; Profile history shows one event with reason Avariya.
  - 3c: with no contacts → button reads "Yaqinlarni qo'shish" → lands on Profile.
  - 3d: geolocation denied in the browser context → sheet opens at once; after ~8 s "Joylashuv aniqlanmadi"; message contains "Joylashuv: aniqlanmadi".
  - 3e: open the navigator, hold its SOS → sheet above the map; "Men xavfsizman" → back in the navigator, same stage.
  - Then `npm test`, `npx tsc --noEmit`, `npx expo lint` — all clean.

- [ ] **Step 5: Commit** — `git add mobile/src/components/SosButton.tsx mobile/src/roles/driver/DriverOverlays.tsx mobile/src/components/NavigatorScreen.tsx && git commit -m "Add hold-to-trigger SOS button and sheet for drivers"`
