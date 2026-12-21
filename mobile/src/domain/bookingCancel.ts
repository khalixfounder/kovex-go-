// A driver can take back a booking until the cargo is on the truck:
// a waiting request is withdrawn, an accepted one is cancelled with a reason.
import type { BookingRequest } from '../shared/core';

export const CANCEL_REASONS = ['breakdown', 'not-ready', 'terms', 'other-load', 'personal', 'other'] as const;
export type CancelReason = (typeof CANCEL_REASONS)[number];
export type CancelLang = 'uz' | 'ru' | 'en';
export type CancelKind = 'withdraw' | 'cancel' | 'loaded';

const LABELS: Record<CancelReason, Record<CancelLang, string>> = {
  breakdown: { uz: 'Mashina buzildi', ru: 'Машина сломалась', en: 'Truck broke down' },
  'not-ready': { uz: 'Yuk tayyor emas / uzoq kutish', ru: 'Груз не готов / долгое ожидание', en: 'Cargo not ready / long wait' },
  terms: { uz: 'Shartlar o‘zgardi', ru: 'Условия изменились', en: 'Terms changed' },
  'other-load': { uz: 'Boshqa yuk oldim', ru: 'Взял другой груз', en: 'Took another load' },
  personal: { uz: 'Shaxsiy sabab', ru: 'Личная причина', en: 'Personal reason' },
  other: { uz: 'Boshqa', ru: 'Другое', en: 'Other' },
};

export const isCancelReason = (value: unknown): value is CancelReason =>
  typeof value === 'string' && (CANCEL_REASONS as readonly string[]).includes(value);

export const cancelReasonLabel = (reason: CancelReason, lang: CancelLang) => LABELS[reason][lang];

export const cancelNeedsNote = (reason: CancelReason) => reason === 'other';

/**
 * Loaded means stage 2 or later: the cargo is on the truck and only the shipper can settle it.
 * loadedAt is stamped on the booking itself, so this holds even when another trip is the active one.
 */
export function canCancel(status: BookingRequest['status'], tripStage: number | null, loadedAt?: string): CancelKind | null {
  if (status === 'requested') return 'withdraw';
  if (status !== 'accepted') return null;
  return loadedAt || (tripStage !== null && tripStage >= 2) ? 'loaded' : 'cancel';
}

/** The saved active trip belongs to a booking the driver has cancelled (e.g. the app died mid-cancel). */
export const isStaleTrip = (trip: { bookingId: string; stage: number } | null, bookings: Pick<BookingRequest, 'id' | 'status'>[]) =>
  Boolean(trip && bookings.find((booking) => booking.id === trip.bookingId)?.status === 'cancelled');

export function applyCancel(
  booking: BookingRequest,
  input: { reason?: CancelReason; note?: string; at: string },
): BookingRequest {
  const note = input.note?.trim();
  return {
    ...booking,
    status: 'cancelled',
    cancelledAt: input.at,
    updatedAt: input.at,
    cancelReason: input.reason,
    cancelNote: note ? note : undefined,
  };
}

/** A booking that still holds the load for this driver: not declined, not cancelled. */
export const isLiveBooking = (booking: Pick<BookingRequest, 'status'> | undefined) =>
  Boolean(booking && booking.status !== 'rejected' && booking.status !== 'cancelled');

const LINE = {
  driver: { uz: 'Bekor qilindi · ', ru: 'Отменено · ', en: 'Cancelled · ' },
  shipper: { uz: 'Haydovchi bekor qildi: ', ru: 'Водитель отменил: ', en: 'Driver cancelled: ' },
  withdrawnDriver: { uz: 'So‘rov qaytarib olindi', ru: 'Запрос отозван', en: 'Request withdrawn' },
  withdrawnShipper: { uz: 'Haydovchi so‘rovni qaytarib oldi', ru: 'Водитель отозвал запрос', en: 'Driver withdrew the request' },
};

const two = (n: number) => String(n).padStart(2, '0');
/** "dd.mm HH:MM" in local time; empty for a missing or broken date. */
function shortWhen(iso: string | undefined) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return `${two(d.getDate())}.${two(d.getMonth() + 1)} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** Status line of a cancelled booking, as the driver or the shipper sees it. The shipper also gets the time. */
export function cancelledLine(booking: Pick<BookingRequest, 'cancelReason' | 'cancelNote' | 'cancelledAt'>, lang: CancelLang, viewer: 'driver' | 'shipper') {
  const when = viewer === 'shipper' ? shortWhen(booking.cancelledAt) : '';
  const time = when ? ` · ${when}` : '';
  if (!booking.cancelReason) return (viewer === 'driver' ? LINE.withdrawnDriver : LINE.withdrawnShipper)[lang] + time;
  const note = booking.cancelNote ? ` — ${booking.cancelNote}` : '';
  return `${LINE[viewer][lang]}${cancelReasonLabel(booking.cancelReason, lang)}${note}${time}`;
}
