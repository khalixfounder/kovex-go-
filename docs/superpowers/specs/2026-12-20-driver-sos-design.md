# Driver SOS — design

Date: 2026-12-20 · Status: approved in conversation · Size: small project

## Why

Drivers run long routes (Tashkent → Almaty, Moscow, Dushanbe) alone, often at night and
across borders. When something goes wrong (crash, breakdown, robbery, medical emergency)
they need help in seconds, with their exact location, without hunting through menus.
The owner asked for it to be "very easy and useful".

## Goals

- One always-visible red SOS button for drivers: on the driver home screen and in the navigator.
- From the button to a call to emergency services in two actions or fewer.
- Send the driver's live GPS location to 1–3 trusted contacts they set up in advance.
- Keep a record of every SOS (time, place, reason, trip).
- Works today with no server.

## Non-goals (now)

- Alerting a dispatcher, the carrier company or the shipper. Needs the server (roadmap
  step 2); the SOS record is shaped so it can be sent later.
- Silent background SMS. iOS does not allow it; the app opens a prefilled message the driver sends.
- SOS for shipper, carrier-company office or broker roles.

## Anti-goals

- False alarms from a pocket tap: a single tap must never call or message anyone.
- Any step that blocks help: no required reason, no required contacts, no network
  requirement to call 112.

## How it works (as the driver meets it)

1. **Button.** Red round "SOS" button, bottom-right on driver home and in the navigator.
2. **Hold to trigger.** Press and hold; a ring fills over 3 seconds with "3·2·1". Releasing
   early cancels. Short tap shows a hint "Hold for 3 seconds".
3. **SOS sheet** (full-screen, red header, location already being fetched):
   - Big button **"112 ga qo'ng'iroq"**; smaller **102 Politsiya** and **103 Tez yordam**.
   - Big button **"Yaqinlarimga xabar"**: opens SMS (or WhatsApp) to the trusted contacts
     with a prefilled text: "SOS! <name> yordam kerak. <reason>. Joylashuv: <maps link>.
     Reys: <route>. Vaqt: <time>".
   - Optional reason chips: Avariya · Mashina buzildi · Hujum / talonchilik · Tibbiy yordam.
     Default reason: "Favqulodda holat". Choosing a reason updates the message text.
   - Location line: "Joylashuvingiz: 41.31, 69.28 (±12 m)" or "Joylashuv aniqlanmoqda…".
   - "Men xavfsizman" closes the sheet.
4. **No contacts yet:** the message button reads "Yaqinlarni qo'shish" and opens the contact
   setup; 112 still works.
5. **Trusted contacts** live in Profile → "SOS kontaktlari": up to 3, name + phone, add/remove.
   A one-time nudge on driver home ("SOS uchun yaqinlaringizni qo'shing") until at least one is saved.
6. **SOS history** in the same Profile section: time, reason, location link, trip.

## Rules

- An SOS is recorded as soon as the hold completes, even if the driver calls nobody.
- Location: the freshest fix available (live GPS; else last known; else none). Never block on it.
- Phone numbers are stored with the country code (+998 default).
- Everything is device-local per driver account (same as the wallet), keyed by the driver's phone.

## Approaches considered

1. **Device-only now, server later (chosen).** Calls via the phone dialer, messages via
   prefilled SMS/WhatsApp links, records in device storage. Ships now, no accounts or costs.
2. **Wait for the server.** Would allow dispatcher alerts, but leaves drivers with nothing until then.
3. **Automatic SMS gateway (Eskiz.uz) from the app.** Sends without the driver pressing
   send, but needs the server and a paid SMS account; fits roadmap step 2 as an addition.

## Builder's calls

- Reason optional instead of a required step (owner asked for "very easy"). — my call
- Hold length 3 s; 112 as the primary number (works in UZ, KZ, RU, TJ); 102/103 as extras. — my call
- No new native modules: dialer and messages through links, location through expo-location
  (native) and the browser geolocation API (web). — my call
- Copy in uz / ru / en like the rest of the app. — my call
