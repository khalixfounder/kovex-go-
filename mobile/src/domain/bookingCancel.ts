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

/** Loaded means stage 2 or later: the cargo is on the truck and only the shipper can settle it. */
export function canCancel(status: BookingRequest['status'], tripStage: number | null): CancelKind | null {
  if (status === 'requested') return 'withdraw';
  if (status !== 'accepted') return null;
  return tripStage !== null && tripStage >= 2 ? 'loaded' : 'cancel';
}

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
