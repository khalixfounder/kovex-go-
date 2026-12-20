// Checks that a trip stage really happened: the truck is at the address
// (a live GPS fix, accurate enough, inside the radius) and, where the stage
// needs it, photos taken on the spot.

export type GpsFix = { latitude: number; longitude: number; accuracy: number | null; at: number };
export type Point = { latitude: number; longitude: number };

/** Depots and warehouses are large; GPS drifts near buildings. */
export const ARRIVAL_RADIUS_M = 500;
/** A fix worse than this cannot prove where the truck is. */
export const MAX_ACCURACY_M = 200;
/** A fix older than this is stale. */
export const MAX_FIX_AGE_MS = 2 * 60_000;

export type ArrivalCheck =
  | { ok: true; distance: number }
  | { ok: false; reason: 'no-gps' | 'stale' | 'inaccurate' | 'far'; distance?: number };

export function metresBetween(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 6_371_000 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function checkArrival(fix: GpsFix | null, target: Point | null, now = Date.now()): ArrivalCheck {
  if (!fix || !target) return { ok: false, reason: 'no-gps' };
  if (now - fix.at > MAX_FIX_AGE_MS) return { ok: false, reason: 'stale' };
  const distance = metresBetween(fix, target);
  if (fix.accuracy !== null && fix.accuracy > MAX_ACCURACY_M) return { ok: false, reason: 'inaccurate', distance };
  if (distance > ARRIVAL_RADIUS_M) return { ok: false, reason: 'far', distance };
  return { ok: true, distance };
}

export type ProofPhoto = { uri: string; kind: 'cargo' | 'document'; at: string };

export type StageProof = {
  stage: number;
  at: string;
  position: { latitude: number; longitude: number; accuracy: number | null } | null;
  photos: ProofPhoto[];
};

/** What each "next" button needs before it unlocks. */
export const stageNeeds: Record<number, { atTarget: boolean; cargo: number; document: number }> = {
  0: { atTarget: true, cargo: 0, document: 0 },  // "I have arrived" at the pickup
  1: { atTarget: true, cargo: 1, document: 1 },  // "Loaded": cargo photo + CMR / waybill
  2: { atTarget: true, cargo: 1, document: 1 },  // "Delivered": unloaded cargo + signed CMR
};

export function photosMissing(stage: number, photos: ProofPhoto[]) {
  const need = stageNeeds[stage] ?? { atTarget: false, cargo: 0, document: 0 };
  return {
    cargo: Math.max(0, need.cargo - photos.filter((p) => p.kind === 'cargo').length),
    document: Math.max(0, need.document - photos.filter((p) => p.kind === 'document').length),
  };
}

export const proofKey = (bookingId: string) => `kovex.tripProof.${bookingId}`;
