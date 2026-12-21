// Driver SOS: the rules and the texts, with no React Native imports so they can
// be tested in Node. Storage and location live in components/useSos.ts.

export type SosLang = 'uz' | 'ru' | 'en';
export type SosReason = 'emergency' | 'crash' | 'breakdown' | 'attack' | 'medical';
export type SosContact = { name: string; phone: string };
export type SosPosition = { latitude: number; longitude: number; accuracy: number | null };
export type SosEvent = {
  id: string;
  at: string;
  reason: SosReason;
  position: SosPosition | null;
  tripId?: string;
  tripRoute?: string;
};

export const SOS_HOLD_MS = 3000;
export const MAX_SOS_CONTACTS = 3;
export const SOS_LOG_LIMIT = 50;
export const EMERGENCY_NUMBERS = { general: '112', police: '102', ambulance: '103' } as const;

export const SOS_REASONS: SosReason[] = ['emergency', 'crash', 'breakdown', 'attack', 'medical'];

const REASON_LABELS: Record<SosLang, Record<SosReason, string>> = {
  uz: {
    emergency: 'Favqulodda holat',
    crash: 'Avariya',
    breakdown: 'Mashina buzildi',
    attack: 'Hujum / talonchilik',
    medical: 'Tibbiy yordam',
  },
  ru: {
    emergency: 'Экстренная ситуация',
    crash: 'Авария',
    breakdown: 'Поломка машины',
    attack: 'Нападение / грабёж',
    medical: 'Нужна медицинская помощь',
  },
  en: {
    emergency: 'Emergency',
    crash: 'Crash',
    breakdown: 'Vehicle breakdown',
    attack: 'Attack / robbery',
    medical: 'Medical help',
  },
};

export function sosReasonLabel(reason: SosReason, lang: SosLang) {
  return REASON_LABELS[lang][reason];
}

/** The app's language setting mapped onto the three SOS languages. */
export function sosLang(language: string): SosLang {
  // Kazakh and Kyrgyz families read Russian; Turkish, Azerbaijani and Turkmen get English.
  if (language === 'ru' || language === 'tj' || language === 'kk' || language === 'ky') return 'ru';
  if (language === 'en' || language === 'tr' || language === 'az' || language === 'tk') return 'en';
  return 'uz';
}

/**
 * Digits with the country code, or null when it cannot be a phone number.
 * Accepts the local forms drivers type: "90 123 45 67", "8 90 123 45 67" and
 * "0 90…" (Uzbekistan), "8 701…" (Kazakhstan/Russia) and an "00" prefix.
 */
export function normalizePhone(input: string): string | null {
  let digits = (input ?? '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 9) return `998${digits}`;
  if (digits.length === 10 && (digits.startsWith('8') || digits.startsWith('0'))) return `998${digits.slice(1)}`;
  if (digits.length === 11 && digits.startsWith('8')) return `7${digits.slice(1)}`;
  if (digits.startsWith('0')) return null;
  if (digits.startsWith('998')) return digits.length === 12 ? digits : null;
  if (digits.startsWith('7')) return digits.length === 11 ? digits : null;
  if (digits.length >= 10 && digits.length <= 15) return digits;
  return null;
}

export type AddContactError = 'name' | 'phone' | 'duplicate' | 'full';

export function addContact(
  list: SosContact[],
  contact: { name: string; phone: string },
): { ok: true; list: SosContact[] } | { ok: false; error: AddContactError } {
  if (list.length >= MAX_SOS_CONTACTS) return { ok: false, error: 'full' };
  const name = contact.name.trim();
  if (!name) return { ok: false, error: 'name' };
  const phone = normalizePhone(contact.phone);
  if (!phone) return { ok: false, error: 'phone' };
  if (list.some((c) => c.phone === phone)) return { ok: false, error: 'duplicate' };
  return { ok: true, list: [...list, { name, phone }] };
}

export function removeContact(list: SosContact[], phone: string) {
  return list.filter((c) => c.phone !== phone);
}

export function mapsLink(p: SosPosition) {
  return `https://maps.google.com/?q=${p.latitude.toFixed(6)},${p.longitude.toFixed(6)}`;
}

const pad = (n: number) => String(n).padStart(2, '0');

function localTime(at: Date) {
  return `${pad(at.getDate())}.${pad(at.getMonth() + 1)}.${at.getFullYear()} ${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

const MESSAGE: Record<SosLang, { help: string; place: string; unknown: string; trip: string; time: string }> = {
  uz: { help: 'yordam kerak', place: 'Joylashuv', unknown: 'aniqlanmadi', trip: 'Reys', time: 'Vaqt' },
  ru: { help: 'нужна помощь', place: 'Местоположение', unknown: 'не определено', trip: 'Рейс', time: 'Время' },
  en: { help: 'needs help', place: 'Location', unknown: 'unknown', trip: 'Trip', time: 'Time' },
};

export function buildSosMessage(input: {
  name: string;
  reason: SosReason;
  lang: SosLang;
  position: SosPosition | null;
  tripRoute?: string;
  at: Date;
}) {
  const t = MESSAGE[input.lang];
  const place = input.position ? mapsLink(input.position) : t.unknown;
  const trip = input.tripRoute ? ` ${t.trip}: ${input.tripRoute}.` : '';
  return `SOS! ${input.name} ${t.help}. ${sosReasonLabel(input.reason, input.lang)}. ${t.place}: ${place}.${trip} ${t.time}: ${localTime(input.at)}`;
}

/** iOS separates the body with "&", Android and browsers with "?". */
export function smsUrl(phones: string[], body: string, platform: 'ios' | 'android' | 'web') {
  const to = phones.map((p) => `+${p}`).join(',');
  return `sms:${to}${platform === 'ios' ? '&' : '?'}body=${encodeURIComponent(body)}`;
}

export function appendEvent(log: SosEvent[], event: SosEvent) {
  return [event, ...log].slice(0, SOS_LOG_LIMIT);
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

export function isSosContact(v: unknown): v is SosContact {
  return isObject(v) && typeof v.name === 'string' && typeof v.phone === 'string';
}

function isSosPosition(v: unknown): v is SosPosition {
  return (
    isObject(v) &&
    typeof v.latitude === 'number' &&
    typeof v.longitude === 'number' &&
    (v.accuracy === null || typeof v.accuracy === 'number')
  );
}

export function isSosEvent(v: unknown): v is SosEvent {
  return (
    isObject(v) &&
    typeof v.id === 'string' &&
    typeof v.at === 'string' &&
    SOS_REASONS.includes(v.reason as SosReason) &&
    (v.position === null || isSosPosition(v.position)) &&
    (v.tripId === undefined || typeof v.tripId === 'string') &&
    (v.tripRoute === undefined || typeof v.tripRoute === 'string')
  );
}

export const sosContactsKey = (phoneKey: string) => `kovex.sosContacts.${phoneKey}`;
export const sosLogKey = (phoneKey: string) => `kovex.sosLog.${phoneKey}`;
