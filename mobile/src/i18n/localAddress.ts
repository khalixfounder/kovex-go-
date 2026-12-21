// Addresses are never machine-translated ("Juma shahri" must not become «город Пятница»).
// With coordinates they come from the map service in the reader's language; without, the
// saved label only changes script.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import type { LocationPoint } from '../components/locationTypes';
import type { Language } from '../shared/core';
import { latinToCyrillic, scriptOf, toScript } from './cyrillic';
import { translateTarget } from './languages';
import { useReaderLanguage } from './TranslatorProvider';

type AddressParts = Partial<Record<
  'road' | 'neighbourhood' | 'quarter' | 'suburb' | 'city_district' | 'district' | 'subregion' | 'city' | 'town' |
  'village' | 'municipality' | 'county' | 'state' | 'country' | 'country_code',
  string
>>;

const STORAGE_KEY = 'kovex.addressCache';
const MAX_SAVED = 2000;

export const addressCacheKey = (point: LocationPoint, target: string) =>
  `${target}:${point.latitude.toFixed(5)},${point.longitude.toFixed(5)}`;

/** Saved labels are Uzbek (Latin) already; only the other languages ask the map service. */
export const needsGeocoder = (language: Language) => language !== 'uz-Latn' && language !== 'uz-Cyrl';

export function fallbackAddress(text: string | undefined, language: Language): string | undefined {
  if (!text) return text;
  if (language === 'uz-Cyrl') return latinToCyrillic(text);
  return toScript(text, scriptOf(language), language);
}

/** Returns how long to wait before the next request, booking that slot (Nominatim: 1 request/s). */
export function createThrottle(intervalMs: number, now: () => number = Date.now) {
  let nextFree = 0;
  return () => {
    const at = Math.max(now(), nextFree);
    nextFree = at + intervalMs;
    return at - now();
  };
}

/** City first, then district and street, in the map service's own words. */
export function formatPlainAddress(address: AddressParts): string {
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
  ].filter((part): part is string => Boolean(part && part.trim()));
  return parts.filter((part, index) => parts.indexOf(part) === index).join(', ');
}

const memory = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();
const throttle = createThrottle(1000);
let loaded: Promise<void> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function loadSaved() {
  loaded ??= AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') {
        for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof value === 'string') memory.set(key, value);
        }
      }
    })
    .catch(() => undefined);
  return loaded;
}

function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const entries = [...memory.entries()].slice(-MAX_SAVED);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(entries))).catch(() => undefined);
  }, 1000);
}

async function geocode(point: LocationPoint, target: string): Promise<string | null> {
  const wait = throttle();
  if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.search = new URLSearchParams({
      lat: String(point.latitude),
      lon: String(point.longitude),
      format: 'jsonv2',
      addressdetails: '1',
      zoom: '16',
      'accept-language': target,
    }).toString();
    const response = await fetch(url, { headers: { 'Accept-Language': target }, signal: controller.signal });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    const address = (data as { address?: unknown }).address;
    if (!address || typeof address !== 'object') return null;
    const text = formatPlainAddress(address as AddressParts);
    return text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function lookup(point: LocationPoint, target: string): Promise<string | null> {
  const key = addressCacheKey(point, target);
  const known = memory.get(key);
  if (known) return Promise.resolve(known);
  let request = pending.get(key);
  if (!request) {
    request = loadSaved().then(async () => {
      const saved = memory.get(key);
      if (saved) return saved;
      const found = await geocode(point, target);
      if (found) { memory.set(key, found); save(); }
      return found;
    });
    request.finally(() => pending.delete(key)).catch(() => undefined);
    pending.set(key, request);
  }
  return request;
}

/** The address in the reader's language: the saved label (script changed) until the map service answers. */
export function useLocalAddress(point: LocationPoint | undefined, fallback: string | undefined): string | undefined {
  const language = useReaderLanguage();
  const target = translateTarget(language);
  const geocoded = point && needsGeocoder(language) ? memory.get(addressCacheKey(point, target)) : undefined;
  const [, setVersion] = useState(0);
  const lat = point?.latitude;
  const lon = point?.longitude;
  useEffect(() => {
    if (lat === undefined || lon === undefined || !needsGeocoder(language)) return undefined;
    let live = true;
    const spot = { label: '', latitude: lat, longitude: lon };
    if (memory.has(addressCacheKey(spot, target))) return undefined;
    void lookup(spot, target).then((found) => { if (live && found) setVersion((v) => v + 1); });
    return () => { live = false; };
  }, [lat, lon, language, target]);
  return geocoded ?? fallbackAddress(fallback, language);
}
