# Driver Cancel Booking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A driver can withdraw a waiting booking request or cancel an accepted booking (with a reason) until the cargo is loaded.

**Architecture:** Pure rules in `src/domain/bookingCancel.ts` (tested); `cancelBooking` in `useRoleHome` updates the booking, frees the trip; a reason sheet component reused from home and the navigator.

**Tech Stack:** Expo SDK 54, React Native + web, AsyncStorage, `tsx --test`.

**Spec:** `docs/superpowers/specs/2026-12-21-cancel-booking-design.md`

## Global Constraints

- Cancellable: status `requested`; status `accepted` while the trip stage is 0 or 1 (or no trip started). Never at stage ≥ 2 or status `delivered`/`rejected`/`cancelled`.
- Reasons (value → uz label): `breakdown` Mashina buzildi · `not-ready` Yuk tayyor emas / uzoq kutish · `terms` Shartlar o‘zgardi · `other-load` Boshqa yuk oldim · `personal` Shaxsiy sabab · `other` Boshqa (note required). ru/en labels in the same file.
- Booking fields added: `status: 'cancelled'`, `cancelledAt?: string`, `cancelReason?: CancelReason`, `cancelNote?: string`; the validator in `core.ts` accepts them.
- Same look as the payment-undo sheet in `DriverWallet.tsx`; confirm button red `#DC2626`.

## Review Focus

1. Cancelling the trip that is open in the navigator → navigator closes, home shows no active trip, reload keeps it cancelled. (Task 2 browser check b.)
2. Cancelled load capacity → other drivers see the full tonnes again. (Task 1 test `cancelled booking frees capacity`.)
3. Stage 2 trip → no cancel button anywhere; the "Yuk mashinada…" line shows instead. (Task 2 browser check c.)
4. A cancelled load booked again → a new request is created, the old cancelled one stays in history. (Task 1 test `can request again after cancel`.)
5. "Boshqa" without a note → confirm disabled. (Task 2 browser check a.)

---

### Task 1: Rules and state

**Files:** Create `mobile/src/domain/bookingCancel.ts`, `mobile/src/domain/bookingCancel.test.ts`; Modify `mobile/src/shared/core.ts`, `mobile/src/domain/loadCapacity.ts` (only if it counts anything but accepted/delivered), `mobile/src/roles/shared/useRoleHome.tsx`.

**Interfaces — Produces:**
- `type CancelReason = 'breakdown' | 'not-ready' | 'terms' | 'other-load' | 'personal' | 'other'`; `CANCEL_REASONS`; `cancelReasonLabel(r: CancelReason, lang: 'uz' | 'ru' | 'en'): string`; `cancelNeedsNote(r: CancelReason): boolean`.
- `canCancel(status: BookingRequest['status'], tripStage: number | null): 'withdraw' | 'cancel' | 'loaded' | null` — `requested` → `withdraw`; `accepted` with stage null/0/1 → `cancel`; `accepted` with stage ≥ 2 → `loaded`; otherwise `null`.
- `applyCancel(b: BookingRequest, input: { reason?: CancelReason; note?: string; at: string }): BookingRequest`.
- In `useRoleHome`: `cancelBooking(bookingId: string, input: { reason?: CancelReason; note?: string }): void` (persists `kovex.bookingRequests`; clears active trip + closes navigator when it is this booking); exported through the home context.

- [ ] **Step 1: Failing tests** — `canCancel` table (requested/null → withdraw; accepted/0 → cancel; accepted/1 → cancel; accepted/2 → loaded; delivered/null → null; cancelled → null); `applyCancel` sets status/at/reason/note; `cancelled booking frees capacity` (capacity of a load with one accepted 10 t booking then cancelled → remaining back to full); `can request again after cancel` (the existing booking lookup treats `cancelled` like `rejected`).
- [ ] **Step 2: Run** `cd mobile && npm test` — Expected: FAIL, cannot find `./bookingCancel`.
- [ ] **Step 3: Implement** the domain file, extend the status union + validator, `cancelBooking`, and make every place that treats `rejected` as "no booking" treat `cancelled` the same (grep `'rejected'`).
- [ ] **Step 4: Run** `npm test && npx tsc --noEmit` — PASS.
- [ ] **Step 5: Commit** — `git commit -m "Let a driver cancel a booking: rules and state"`

### Task 2: Sheet, buttons and shipper view

**Files:** Create `mobile/src/components/CancelBookingSheet.tsx`; Modify `mobile/src/roles/driver/DriverHome.tsx`, `mobile/src/components/NavigatorScreen.tsx` (+ prop `onCancelTrip?: () => void` from `DriverOverlays.tsx`), `mobile/src/roles/shipper/ShipperLoads.tsx`, `mobile/src/roles/shared/ProfileScreen.tsx` (requests list), `mobile/src/roles/carrier/CarrierTrips.tsx` and `DriverExpenses.tsx` status labels.

**Interfaces — Consumes:** Task 1. **Produces:** `CancelBookingSheet({ visible, mode: 'withdraw' | 'cancel', language, onConfirm(input), onClose })`.

- [ ] **Step 1: Browser checks first** (fail now: no button):
  - a: accepted booking → "Reysni bekor qilish" → sheet; confirm disabled until a reason; "Boshqa" needs a note; confirm → card shows "Bekor qilindi · <sabab>", not in "Faol reyslar"; reload keeps it.
  - b: navigator open at stage 0 → cancel from its sheet → navigator closes, no active trip.
  - c: stage 2 → no cancel button; "Yuk mashinada. Bekor qilish uchun yuk egasi bilan bog‘laning".
  - d: waiting request → "So‘rovni qaytarib olish" → confirm → status cancelled, no reason asked.
  - e: shipper account on the same device → the request shows "Haydovchi bekor qildi: <sabab>".
- [ ] **Step 2: Implement.**
- [ ] **Step 3: Browser checks pass; `npm test && npx tsc --noEmit && npx expo lint` clean.**
- [ ] **Step 4: Commit** — `git commit -m "Add cancel booking sheet for drivers and show it to shippers"`
