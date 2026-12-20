// Part loads: one listing can be shared by several trucks. Each booking or
// price offer may claim a number of tonnes; accepted claims are subtracted
// from the listing's total, and the listing stays open until nothing is left.

export type CapacityClaim = {
  loadId: string;
  status?: string;
  /** Tonnes claimed. Missing means the whole load (older data, full-truck bookings). */
  tonnes?: number;
};

export type Capacity = {
  /** False when the listing has no usable weight: it is then booked as a whole. */
  known: boolean;
  total: number;
  taken: number;
  remaining: number;
  full: boolean;
};

const round = (value: number) => Math.round(value * 10) / 10;

export function parseTonnes(value: string | number | undefined): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? round(value) : undefined;
  if (!value) return undefined;
  const match = value.replace(/\s/g, '').replace(',', '.').match(/\d+(?:\.\d+)?/);
  const number = match ? Number(match[0]) : NaN;
  return Number.isFinite(number) && number > 0 ? round(number) : undefined;
}

export const formatTonnes = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

export function claimTonnes(claim: CapacityClaim, total: number) {
  return claim.tonnes && claim.tonnes > 0 ? claim.tonnes : total;
}

export function computeCapacity(
  total: number | undefined,
  loadId: string,
  claims: CapacityClaim[],
): Capacity {
  const accepted = claims.filter((claim) => claim.loadId === loadId && (claim.status === 'accepted' || claim.status === 'delivered'));
  if (!total || total <= 0) {
    const full = accepted.length > 0;
    return { known: false, total: 0, taken: 0, remaining: 0, full };
  }
  const taken = round(accepted.reduce((sum, claim) => sum + claimTonnes(claim, total), 0));
  const remaining = Math.max(0, round(total - taken));
  return { known: true, total, taken: Math.min(total, taken), remaining, full: remaining <= 0 };
}

/** Whether a claim still fits into what is left of the load. */
export function claimFits(claim: CapacityClaim, capacity: Capacity) {
  if (capacity.full) return false;
  if (!capacity.known) return true;
  return claimTonnes(claim, capacity.total) <= capacity.remaining + 1e-9;
}
