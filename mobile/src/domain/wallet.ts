import type { PriceCurrency } from '../shared/core';

// Driver wallet: one entry per finished trip, kept on the device.
// Money is settled between driver and shipper (cash or bank) until an online
// payout provider is connected, so the driver marks a trip as paid once the
// money is in hand; until then it counts as "owed to you".

export type WalletEntry = {
  id: string;
  bookingId: string;
  route: string;
  cargo: string;
  amount: number;
  currency: PriceCurrency;
  completedAt: string;
  paid: boolean;
  paidAt?: string;
  /** Delivered through the checked flow: GPS at both addresses, cargo and CMR photos. */
  verified?: boolean;
  /** Every time a "paid" mark was taken back, and why. Newest last. */
  paymentUndos?: PaymentUndo[];
};

export type PaymentUndoReason = 'refunded' | 'not-received' | 'partial' | 'mistake' | 'other';
export type PaymentUndo = { at: string; reason: PaymentUndoReason; note?: string; paidAt?: string };

export const PAYMENT_UNDO_REASONS: PaymentUndoReason[] = ['refunded', 'not-received', 'partial', 'mistake', 'other'];

/** "Other" means nothing on its own, so it needs the driver's words. */
export function undoNeedsNote(reason: PaymentUndoReason) {
  return reason === 'other';
}

export function isPaymentUndo(value: unknown): value is PaymentUndo {
  if (typeof value !== 'object' || value === null) return false;
  const u = value as Record<string, unknown>;
  return typeof u.at === 'string' && (PAYMENT_UNDO_REASONS as string[]).includes(u.reason as string) &&
    (u.note === undefined || typeof u.note === 'string') && (u.paidAt === undefined || typeof u.paidAt === 'string');
}

export type ExpenseLike = { amount: number; currency: string; createdAt: string };

export type WalletPeriod = 'today' | 'week' | 'month' | 'all';

const CURRENCIES: PriceCurrency[] = ['USD', 'UZS', 'RUB', 'KZT', 'TJS'];

export const walletKey = (phoneKey: string) => `kovex.driverWallet.${phoneKey || 'driver'}`;

/** Reads "$1 400", "1 400 USD", "15 000 000 so‘m", "2,5 mln UZS"… into an amount and a currency. */
export function parsePrice(text: string, fallback: PriceCurrency = 'USD'): { amount: number; currency: PriceCurrency } | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  let currency: PriceCurrency = fallback;
  if (/\$|usd|dollar|доллар/.test(lower)) currency = 'USD';
  else if (/uzs|so['‘’ʻ]?m|сум|сўм/.test(lower)) currency = 'UZS';
  else if (/rub|₽|руб/.test(lower)) currency = 'RUB';
  else if (/kzt|₸|тенге|tenge/.test(lower)) currency = 'KZT';
  else if (/tjs|сомони|somoni/.test(lower)) currency = 'TJS';
  const match = text.match(/\d[\d\s,]*(?:\.\d+)?/);
  if (!match) return null;
  let amount = Number(match[0].replace(/[\s,]/g, ''));
  if (/\bmln\b|млн/.test(lower)) amount *= 1_000_000;
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { amount, currency };
}

export function isWalletEntry(value: unknown): value is WalletEntry {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return typeof e.id === 'string' && typeof e.bookingId === 'string' && typeof e.route === 'string' &&
    typeof e.amount === 'number' && Number.isFinite(e.amount) && e.amount > 0 &&
    typeof e.currency === 'string' && (CURRENCIES as string[]).includes(e.currency) &&
    typeof e.completedAt === 'string' && typeof e.paid === 'boolean' &&
    (e.paymentUndos === undefined || (Array.isArray(e.paymentUndos) && e.paymentUndos.every(isPaymentUndo)));
}

export function periodStart(period: WalletPeriod, now = new Date()): number {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === 'today') return d.getTime();
  if (period === 'week') {
    const weekday = (d.getDay() + 6) % 7; // Monday first
    return d.getTime() - weekday * 86_400_000;
  }
  if (period === 'month') return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  return 0;
}

/** The currency the driver earns in most, so totals are never mixed. */
export function mainCurrency(entries: WalletEntry[]): PriceCurrency {
  const sums = new Map<PriceCurrency, number>();
  entries.forEach((e) => sums.set(e.currency, (sums.get(e.currency) ?? 0) + 1));
  let best: PriceCurrency = 'USD';
  let count = 0;
  sums.forEach((n, c) => { if (n > count) { best = c; count = n; } });
  return best;
}

export function currenciesIn(entries: WalletEntry[]): PriceCurrency[] {
  return CURRENCIES.filter((c) => entries.some((e) => e.currency === c));
}

export function summarize(entries: WalletEntry[], expenses: ExpenseLike[], currency: PriceCurrency, period: WalletPeriod, now = new Date()) {
  const from = periodStart(period, now);
  const inPeriod = entries.filter((e) => e.currency === currency && Date.parse(e.completedAt) >= from);
  const earned = inPeriod.reduce((sum, e) => sum + e.amount, 0);
  const spent = expenses
    .filter((x) => x.currency === currency && Date.parse(x.createdAt) >= from)
    .reduce((sum, x) => sum + x.amount, 0);
  // What is still owed does not depend on the period: an old unpaid trip is still unpaid.
  const owed = entries.filter((e) => e.currency === currency && !e.paid).reduce((sum, e) => sum + e.amount, 0);
  return { earned, spent, net: earned - spent, owed, trips: inPeriod.length };
}

/** Earnings for each of the last `days` days, oldest first. */
export function dailyEarnings(entries: WalletEntry[], currency: PriceCurrency, days = 7, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Array.from({ length: days }, (_, i) => {
    const start = today - (days - 1 - i) * 86_400_000;
    const end = start + 86_400_000;
    const amount = entries
      .filter((e) => e.currency === currency)
      .filter((e) => { const t = Date.parse(e.completedAt); return t >= start && t < end; })
      .reduce((sum, e) => sum + e.amount, 0);
    return { date: new Date(start), amount };
  });
}

export function formatMoney(amount: number, currency: PriceCurrency) {
  const rounded = currency === 'USD' ? Math.round(amount * 100) / 100 : Math.round(amount);
  const sign = rounded < 0 ? '−' : '';
  const [int, frac] = Math.abs(rounded).toString().split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const body = frac ? `${grouped}.${frac.padEnd(2, '0')}` : grouped;
  return currency === 'USD' ? `${sign}$${body}` : `${sign}${body} ${currency === 'UZS' ? 'so‘m' : currency}`;
}
