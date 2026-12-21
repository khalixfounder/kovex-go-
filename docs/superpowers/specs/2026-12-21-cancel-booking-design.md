# Driver cancels a taken load — design

Date: 2026-12-21 · Status: requested by owner ("olgan yukini otmen qilish funksiyasini ham qo‘sh"), rules are builder's calls · Size: small

## Why

Today a driver who booked or was given a load has no way to give it back: the booking
stays "Bron tasdiqlandi" forever, the load stays taken, and the shipper keeps waiting.
Plans change (breakdown, the shipper is not ready, a better load), and the honest path
must be one tap, with the reason, so the shipper can find another truck quickly.

## Rules

- **What can be cancelled:** a booking request still waiting for an answer, and an
  accepted booking **until the cargo is loaded** — trip stage 0 (going to pickup) or 1
  (at loading). From stage 2 (cargo on the truck) the app does not cancel; it says
  "Yuk mashinada. Bekor qilish uchun yuk egasi bilan bog‘laning" and offers the
  existing call/chat.
- **Waiting request:** "So‘rovni qaytarib olish" with a plain confirm; no reason.
- **Accepted booking:** a sheet asks why (one required choice), like the payment-undo sheet:
  Mashina buzildi · Yuk tayyor emas / uzoq kutish · Shartlar o‘zgardi · Boshqa yuk oldim ·
  Shaxsiy sabab · Boshqa (note required). Confirm button is red: "Reysni bekor qilish".
- **What happens:** booking status becomes `cancelled` with `cancelledAt`, `cancelReason`,
  `cancelNote`; its tonnes return to the load (capacity counts only accepted/delivered),
  the load is back in the market; the active trip and navigator for it close; no wallet
  entry. The driver may request the same load again later.
- **Shipper sees:** in the requests list and on the load, "Haydovchi bekor qildi: <sabab>"
  with the time.
- **Where:** a quiet text button "Reysni bekor qilish" under the trip card on driver home
  (next to "Navigatorni ochish"), and the same in the navigator's bottom sheet at stages 0–1.

## Non-goals

Shipper or company cancelling a driver; penalties or ratings for cancelling (later, with
ratings); notifying the shipper outside the app (no server yet).

## Approaches

1. Status `cancelled` on the booking (chosen) — keeps history and the reason.
2. Delete the booking — loses the reason and the shipper's view; rejected.
