import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
  type AddContactError,
  type SosContact,
  type SosEvent,
  type SosPosition,
  addContact as addToList,
  appendEvent,
  isSosContact,
  isSosEvent,
  removeContact as removeFromList,
  sosContactsKey,
  sosLogKey,
} from '../domain/sos';

// One driver's SOS contacts and SOS history, kept on the device. Every mounted
// copy of the hook with the same phone stays in sync through a shared store, so
// adding a contact in Profile hides the home nudge at once.

type State = { contacts: SosContact[]; log: SosEvent[]; ready: boolean };

const stores = new Map<string, State>();
const listeners = new Map<string, Set<(s: State) => void>>();
const loading = new Map<string, Promise<void>>();

const EMPTY: State = { contacts: [], log: [], ready: false };

function publish(phoneKey: string, next: State) {
  stores.set(phoneKey, next);
  listeners.get(phoneKey)?.forEach((fn) => fn(next));
}

async function readList<T>(key: string, check: (v: unknown) => v is T): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(check) : [];
  } catch {
    return [];
  }
}

function load(phoneKey: string) {
  if (!loading.has(phoneKey)) {
    loading.set(phoneKey, (async () => {
      const [contacts, log] = await Promise.all([
        readList(sosContactsKey(phoneKey), isSosContact),
        readList(sosLogKey(phoneKey), isSosEvent),
      ]);
      publish(phoneKey, { contacts, log, ready: true });
    })());
  }
  return loading.get(phoneKey)!;
}

function save(key: string, value: unknown) {
  AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => undefined);
}

const LOCATE_TIMEOUT_MS = 8000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      () => { clearTimeout(timer); resolve(null); },
    );
  });
}

/**
 * The freshest position available, or null after 8 seconds. Never throws.
 * Order: a fix from the last minute, then a live fix (up to 6 s), then the last
 * known fix of any age — an old position beats "location unknown".
 */
export function locateForSos(timeoutMs = LOCATE_TIMEOUT_MS): Promise<SosPosition | null> {
  if (Platform.OS === 'web') {
    const geo = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
    if (!geo) return Promise.resolve(null);
    const ask = (options: PositionOptions) => new Promise<SosPosition | null>((resolve) => {
      geo.getCurrentPosition(
        (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy ?? null }),
        () => resolve(null),
        options,
      );
    });
    return withTimeout((async () => (
      (await ask({ maximumAge: 60000, timeout: Math.max(6000, timeoutMs - 2000) })) ?? (await ask({ maximumAge: Infinity, timeout: 1500 }))
    ))(), timeoutMs);
  }
  const toPosition = (fix: Location.LocationObject | null): SosPosition | null =>
    fix ? { latitude: fix.coords.latitude, longitude: fix.coords.longitude, accuracy: fix.coords.accuracy ?? null } : null;
  return withTimeout((async () => {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') return null;
    const recent = await Location.getLastKnownPositionAsync({ maxAge: 60000 }).catch(() => null);
    if (recent) return toPosition(recent);
    const live = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 6000);
    if (live) return toPosition(live);
    return toPosition(await Location.getLastKnownPositionAsync().catch(() => null));
  })(), timeoutMs);
}

export type SosPermission = 'granted' | 'prompt' | 'denied' | 'unknown';

/** Whether the app may read the location, without asking. */
export async function sosLocationPermission(): Promise<SosPermission> {
  try {
    if (Platform.OS === 'web') {
      const query = typeof navigator !== 'undefined' ? navigator.permissions?.query : undefined;
      if (!query) return 'unknown';
      const result = await navigator.permissions.query({ name: 'geolocation' });
      return result.state === 'granted' || result.state === 'denied' ? result.state : 'prompt';
    }
    const result = await Location.getForegroundPermissionsAsync();
    if (result.status === 'granted') return 'granted';
    if (result.status === 'denied' && !result.canAskAgain) return 'denied';
    return result.status === 'denied' ? 'denied' : 'prompt';
  } catch {
    return 'unknown';
  }
}

/**
 * Asks for location access ahead of time (when the first SOS contact is saved),
 * so the permission question never appears for the first time in an emergency.
 */
export function primeSosLocation() {
  if (Platform.OS === 'web') {
    navigator.geolocation?.getCurrentPosition(() => undefined, () => undefined, { maximumAge: Infinity, timeout: 30000 });
    return;
  }
  void Location.requestForegroundPermissionsAsync().catch(() => undefined);
}

export function useSos(phoneKey: string) {
  const [state, setState] = useState<State>(() => stores.get(phoneKey) ?? EMPTY);
  const keyRef = useRef(phoneKey);
  keyRef.current = phoneKey;

  useEffect(() => {
    const set = listeners.get(phoneKey) ?? new Set();
    listeners.set(phoneKey, set);
    set.add(setState);
    setState(stores.get(phoneKey) ?? EMPTY);
    void load(phoneKey);
    return () => { set.delete(setState); };
  }, [phoneKey]);

  const current = () => stores.get(keyRef.current) ?? EMPTY;

  const addContact = useCallback((contact: { name: string; phone: string }): { ok: true } | { ok: false; error: AddContactError } => {
    const key = keyRef.current;
    const result = addToList(current().contacts, contact);
    if (!result.ok) return result;
    publish(key, { ...current(), contacts: result.list });
    save(sosContactsKey(key), result.list);
    return { ok: true };
  }, []);

  const removeContact = useCallback((phone: string) => {
    const key = keyRef.current;
    const contacts = removeFromList(current().contacts, phone);
    publish(key, { ...current(), contacts });
    save(sosContactsKey(key), contacts);
  }, []);

  const record = useCallback((event: Omit<SosEvent, 'id' | 'at'>): SosEvent => {
    const key = keyRef.current;
    const full: SosEvent = {
      ...event,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      at: new Date().toISOString(),
    };
    const log = appendEvent(current().log, full);
    publish(key, { ...current(), log });
    save(sosLogKey(key), log);
    return full;
  }, []);

  const updateEvent = useCallback((id: string, patch: Partial<Pick<SosEvent, 'reason' | 'position'>>) => {
    const key = keyRef.current;
    const log = current().log.map((event) => (event.id === id ? { ...event, ...patch } : event));
    publish(key, { ...current(), log });
    save(sosLogKey(key), log);
  }, []);

  return { ...state, addContact, removeContact, record, updateEvent, locate: locateForSos };
}
