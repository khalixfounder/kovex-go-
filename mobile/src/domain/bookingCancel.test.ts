import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type BookingRequest, deduplicateBookingRequests, isBookingRequest } from '../shared/core';
import { computeCapacity } from './loadCapacity';
import {
  CANCEL_REASONS,
  applyCancel,
  canCancel,
  cancelNeedsNote,
  cancelReasonLabel,
  cancelledLine,
  isLiveBooking,
  isStaleTrip,
} from './bookingCancel';

const booking = (patch: Partial<BookingRequest> = {}): BookingRequest => ({
  id: 'b1',
  loadId: 'L1',
  route: 'Toshkent → Samarqand',
  cargo: 'Un',
  price: '3 000 000',
  carrierName: 'Ali',
  status: 'accepted',
  tonnes: 10,
  createdAt: '2026-12-21T08:00:00.000Z',
  ...patch,
});

test('canCancel table', () => {
  assert.equal(canCancel('requested', null), 'withdraw');
  assert.equal(canCancel('accepted', null), 'cancel');
  assert.equal(canCancel('accepted', 0), 'cancel');
  assert.equal(canCancel('accepted', 1), 'cancel');
  assert.equal(canCancel('accepted', 2), 'loaded');
  assert.equal(canCancel('accepted', 3), 'loaded');
  assert.equal(canCancel('delivered', null), null);
  assert.equal(canCancel('rejected', null), null);
  assert.equal(canCancel('cancelled', null), null);
  assert.equal(canCancel('cancelled', 0), null);
});

test('applyCancel sets status, time, reason and note', () => {
  const at = '2026-12-21T09:00:00.000Z';
  const out = applyCancel(booking(), { reason: 'other', note: '  Yo‘l yopiq  ', at });
  assert.equal(out.status, 'cancelled');
  assert.equal(out.cancelledAt, at);
  assert.equal(out.updatedAt, at);
  assert.equal(out.cancelReason, 'other');
  assert.equal(out.cancelNote, 'Yo‘l yopiq');
  const withdrawn = applyCancel(booking({ status: 'requested' }), { at });
  assert.equal(withdrawn.status, 'cancelled');
  assert.equal(withdrawn.cancelReason, undefined);
  assert.equal(withdrawn.cancelNote, undefined);
  assert.ok(isBookingRequest(out), 'a cancelled booking survives a reload');
});

test('reasons and labels', () => {
  assert.deepEqual([...CANCEL_REASONS], ['breakdown', 'not-ready', 'terms', 'other-load', 'personal', 'other']);
  assert.equal(cancelReasonLabel('breakdown', 'uz'), 'Mashina buzildi');
  assert.equal(cancelReasonLabel('other', 'uz'), 'Boshqa');
  for (const reason of CANCEL_REASONS) {
    for (const lang of ['uz', 'ru', 'en'] as const) assert.ok(cancelReasonLabel(reason, lang).length > 0);
  }
  assert.equal(cancelNeedsNote('other'), true);
  assert.equal(cancelNeedsNote('breakdown'), false);
});

test('cancelled booking frees capacity', () => {
  const taken = computeCapacity(10, 'L1', [booking()]);
  assert.equal(taken.remaining, 0);
  const cancelled = applyCancel(booking(), { reason: 'breakdown', at: '2026-12-21T09:00:00.000Z' });
  const freed = computeCapacity(10, 'L1', [cancelled]);
  assert.equal(freed.remaining, 10);
  assert.equal(freed.full, false);
});

test('can request again after cancel', () => {
  const cancelled = applyCancel(booking(), { reason: 'personal', at: '2026-12-21T09:00:00.000Z' });
  assert.equal(isLiveBooking(cancelled), false);
  assert.equal(isLiveBooking(booking({ status: 'rejected' })), false);
  assert.equal(isLiveBooking(booking({ status: 'requested' })), true);
  assert.equal(isLiveBooking(undefined), false);
  const again = booking({ id: 'b2', status: 'requested', createdAt: '2026-12-21T10:00:00.000Z' });
  const kept = deduplicateBookingRequests([cancelled, again]);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].id, 'b2');
});

// Local "dd.mm HH:MM" of an ISO time, the way the shipper sees it.
const when = (iso: string) => {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getDate())}.${two(d.getMonth() + 1)} ${two(d.getHours())}:${two(d.getMinutes())}`;
};

test('cancelledLine for driver and shipper', () => {
  const at = '2026-12-21T09:00:00.000Z';
  const cancelled = applyCancel(booking(), { reason: 'breakdown', at });
  assert.equal(cancelledLine(cancelled, 'uz', 'driver'), 'Bekor qilindi · Mashina buzildi');
  assert.equal(cancelledLine(cancelled, 'uz', 'shipper'), `Haydovchi bekor qildi: Mashina buzildi · ${when(at)}`);
  const other = applyCancel(booking(), { reason: 'other', note: 'Yo‘l yopiq', at });
  assert.equal(cancelledLine(other, 'uz', 'shipper'), `Haydovchi bekor qildi: Boshqa — Yo‘l yopiq · ${when(at)}`);
  const withdrawn = applyCancel(booking({ status: 'requested' }), { at });
  assert.equal(cancelledLine(withdrawn, 'uz', 'driver'), 'So‘rov qaytarib olindi');
  assert.equal(cancelledLine(withdrawn, 'uz', 'shipper'), `Haydovchi so‘rovni qaytarib oldi · ${when(at)}`);
  assert.equal(cancelledLine(cancelled, 'ru', 'shipper'), `Водитель отменил: Машина сломалась · ${when(at)}`);
});

test('a booking that reached loading is never cancellable, whatever the active trip says', () => {
  assert.equal(canCancel('accepted', null, '2026-12-21T09:00:00.000Z'), 'loaded');
  assert.equal(canCancel('accepted', 0, '2026-12-21T09:00:00.000Z'), 'loaded');
  assert.equal(canCancel('accepted', 0, undefined), 'cancel');
});

test('an active trip pointing at a cancelled booking is stale', () => {
  const live = booking({ id: 'A' });
  const gone = applyCancel(booking({ id: 'B' }), { reason: 'personal', at: '2026-12-21T09:00:00.000Z' });
  assert.equal(isStaleTrip({ bookingId: 'A', stage: 1 }, [live, gone]), false);
  assert.equal(isStaleTrip({ bookingId: 'B', stage: 1 }, [live, gone]), true);
  assert.equal(isStaleTrip(null, [live]), false);
});
