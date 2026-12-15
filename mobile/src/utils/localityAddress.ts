import type { LocationPoint } from '../components/locationTypes';

type AddressParts = {
  road?: string;
  neighbourhood?: string;
  quarter?: string;
  suburb?: string;
  city_district?: string;
  district?: string;
  subregion?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state?: string;
  country?: string;
  country_code?: string;
};

type ReverseGeocodeResponse = {
  address?: AddressParts;
  display_name?: string;
  error?: string;
};

const addressFieldNames = [
  'road',
  'neighbourhood',
  'quarter',
  'suburb',
  'city_district',
  'district',
  'subregion',
  'city',
  'town',
  'village',
  'municipality',
  'county',
  'state',
  'country',
  'country_code',
];

function isAddressParts(value: unknown): value is AddressParts {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return addressFieldNames.every((key) => record[key] === undefined || typeof record[key] === 'string');
}

function isReverseGeocodeResponse(value: unknown): value is ReverseGeocodeResponse {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (record.address === undefined || isAddressParts(record.address)) &&
    (record.display_name === undefined || typeof record.display_name === 'string') &&
    (record.error === undefined || typeof record.error === 'string');
}

const addressCache = new Map<string, string>();
const pendingLookups = new Map<string, Promise<string>>();
let lookupQueue = Promise.resolve();
let lastLookupAt = 0;

const cyrillicToLatin: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh',
  ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o‘', қ: 'q', ғ: 'g‘', ҳ: 'h', ң: 'ng', ә: 'a', ө: 'o', ү: 'u', ұ: 'u', і: 'i',
};

function transliterate(value: string) {
  return value.replace(/[Ѐ-ӿ]/g, (char) => {
    const lower = char.toLowerCase();
    const latin = cyrillicToLatin[lower] ?? char;
    return char === lower ? latin : latin.charAt(0).toUpperCase() + latin.slice(1);
  });
}

const knownUzbekNames: [RegExp, string][] = [
  [/^Yunusabad/, 'Yunusobod'],
  [/^Mirzo-Ulugbek/, 'Mirzo Ulug‘bek'],
  [/^Chilanzar/, 'Chilonzor'],
  [/^Shayxantaur/, 'Shayxontohur'],
  [/^Almazar/, 'Olmazor'],
  [/^Yakkasaray/, 'Yakkasaroy'],
  [/^Uchtepin/, 'Uchtepa'],
  [/^Yashnabad/, 'Yashnobod'],
  [/^Mirabad/, 'Mirobod'],
  [/^Kashgar/, 'Qashg‘ar'],
];

// OpenStreetMap usually stores district and street names in Russian.
// Turn the common administrative words into Uzbek, then transliterate.
export function localizeAddressPart(value: string) {
  let text = value.trim();
  if (!/[Ѐ-ӿ]/.test(text)) return text;
  const rules: [RegExp, (name: string) => string][] = [
    [/^(.+?)(?:ский|ской|цкий)\s+район$/i, (name) => `${name} tumani`],
    [/^(.+?)\s+район$/i, (name) => `${name} tumani`],
    [/^район\s+(.+)$/i, (name) => `${name} tumani`],
    [/^(?:улица|ул\.)\s+(.+)$/i, (name) => `${name} ko‘chasi`],
    [/^(.+?)\s+(?:улица|кўчаси|көшесі)$/i, (name) => `${name} ko‘chasi`],
    [/^(?:проспект|пр\.)\s+(.+)$/i, (name) => `${name} shoh ko‘chasi`],
    [/^(?:переулок|тупик)\s+(.+)$/i, (name) => `${name} tor ko‘chasi`],
    [/^(?:микрорайон|мкр\.?)\s+(.+)$/i, (name) => `${name} mavzesi`],
    [/^(.+?)\s+(?:махалля|махалла|маҳалла)$/i, (name) => `${name} mahallasi`],
    [/^(?:махалля|махалла)\s+(.+)$/i, (name) => `${name} mahallasi`],
    [/^(?:посёлок|поселок)\s+(.+)$/i, (name) => `${name} shaharchasi`],
    [/^(?:село|аул)\s+(.+)$/i, (name) => `${name} qishlog‘i`],
    [/^(.+?)ская\s+область$/i, (name) => `${name} viloyati`],
  ];
  for (const [pattern, build] of rules) {
    const match = text.match(pattern);
    if (match) {
      text = build(match[1]);
      break;
    }
  }
  let latin = transliterate(text);
  for (const [pattern, name] of knownUzbekNames) latin = latin.replace(pattern, name);
  return latin;
}

// "Shahar, tuman, mahalla, ko‘cha": the most important part first, so even a
// shortened label says which city and district the point is in.
export function formatLocalityAddress(address: AddressParts, fallback = '') {
  const locality = address.city ?? address.town ?? address.village ?? address.municipality;
  const parts = [
    locality,
    address.city_district,
    address.district,
    address.subregion,
    address.suburb,
    address.county,
    address.quarter,
    address.neighbourhood,
    address.road,
    locality ? undefined : address.state,
    address.country_code && address.country_code !== 'uz' ? address.country : undefined,
  ]
    .map((part) => (part ? localizeAddressPart(part) : undefined))
    .filter((part): part is string => Boolean(part))
    .filter((part, index, list) => {
      const key = part.toLocaleLowerCase();
      const firstIndex = list.findIndex((candidate) => candidate.toLocaleLowerCase() === key);
      // Drop a suburb that only repeats its district ("Yunusobod" next to "Yunusobod tumani").
      const repeatsLonger = list.some((candidate, other) => other !== index && candidate.toLocaleLowerCase().startsWith(`${key} `));
      return firstIndex === index && !repeatsLonger;
    });
  return parts.join(', ') || fallback;
}

export function reverseGeocodeWeb(point: LocationPoint): Promise<string> {
  const cacheKey = `${point.latitude.toFixed(5)},${point.longitude.toFixed(5)}`;
  const cached = addressCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  const pending = pendingLookups.get(cacheKey);
  if (pending) return pending;

  const lookup = lookupQueue.then(async () => {
    const delay = Math.max(0, 1000 - (Date.now() - lastLookupAt));
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    lastLookupAt = Date.now();

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const url = new URL('https://nominatim.openstreetmap.org/reverse');
      url.search = new URLSearchParams({
        lat: String(point.latitude),
        lon: String(point.longitude),
        format: 'jsonv2',
        addressdetails: '1',
        zoom: '16',
        'accept-language': 'uz,ru,en',
      }).toString();
      const response = await fetch(url, {
        headers: { 'Accept-Language': 'uz, ru, en' },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Reverse geocoding failed (${response.status}).`);
      const payload: unknown = await response.json();
      if (!isReverseGeocodeResponse(payload)) throw new Error('Reverse geocoding returned an invalid response.');
      const result = payload;
      if (result.error) throw new Error(result.error);
      const formattedAddress = formatLocalityAddress(result.address ?? {}, result.display_name);
      if (!formattedAddress) throw new Error('No locality details returned for this point.');
      addressCache.set(cacheKey, formattedAddress);
      return formattedAddress;
    } finally {
      clearTimeout(timeout);
    }
  });
  lookupQueue = lookup.then(() => undefined, () => undefined);
  pendingLookups.set(cacheKey, lookup);
  lookup.then(
    () => pendingLookups.delete(cacheKey),
    () => pendingLookups.delete(cacheKey),
  );
  return lookup;
}

type SearchResult = { lat?: unknown; lon?: unknown; display_name?: unknown; address?: unknown };

// Forward geocoding: find places by typed text (city, street). Shares the
// reverse lookup's queue so the public Nominatim limit of 1 request/s holds.
export function searchAddress(query: string): Promise<LocationPoint[]> {
  const text = query.trim();
  if (text.length < 2) return Promise.resolve([]);
  const lookup = lookupQueue.then(async () => {
    const delay = Math.max(0, 1000 - (Date.now() - lastLookupAt));
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    lastLookupAt = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.search = new URLSearchParams({
        q: text,
        format: 'jsonv2',
        addressdetails: '1',
        limit: '6',
        countrycodes: 'uz,kz,kg,tj,tm,ru,by,cn,af,tr',
        'accept-language': 'uz,ru,en',
      }).toString();
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error(`Address search failed (${response.status}).`);
      const payload: unknown = await response.json();
      if (!Array.isArray(payload)) throw new Error('Address search returned an invalid response.');
      return (payload as SearchResult[]).flatMap((item) => {
        const latitude = Number(item.lat);
        const longitude = Number(item.lon);
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return [];
        const fallback = typeof item.display_name === 'string' ? item.display_name : text;
        const label = isAddressParts(item.address) ? formatLocalityAddress(item.address, fallback) : fallback;
        return [{ label, latitude, longitude }];
      });
    } finally {
      clearTimeout(timeout);
    }
  });
  lookupQueue = lookup.then(() => undefined, () => undefined);
  return lookup;
}
