// The bundled interface pack is the engine's starting cache; the device's own cache wins over it.

export type Cache = Record<string, string>;

export function seedCache(pack: Cache, saved: Cache): Cache {
  return { ...pack, ...saved };
}

/** What the device keeps: only what the pack does not already say. */
export function cacheToSave(cache: Cache, pack: Cache): Cache {
  return Object.fromEntries(Object.entries(cache).filter(([key, value]) => pack[key] !== value));
}
