import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addressCacheKey, createThrottle, fallbackAddress, formatPlainAddress, needsGeocoder } from './localAddress';

test('fallback only changes script, never words', () => {
  assert.equal(fallbackAddress('Juma shahri', 'ru'), 'Жума шахри');
  assert.equal(fallbackAddress('Juma shahri', 'uz-Cyrl'), 'Жума шаҳри');
  assert.equal(fallbackAddress('Juma shahri', 'en'), 'Juma shahri');
  assert.equal(fallbackAddress('Самарканд', 'uz-Latn'), 'Samarkand');
  assert.equal(fallbackAddress(undefined, 'ru'), undefined);
});

test('cache key is per point and target', () => {
  const p = { label: 'x', latitude: 39.654321987, longitude: 66.97531 };
  assert.equal(addressCacheKey(p, 'ru'), 'ru:39.65432,66.97531');
  assert.notEqual(addressCacheKey(p, 'ru'), addressCacheKey(p, 'kk'));
});

test('only languages without a saved label ask the map service', () => {
  assert.equal(needsGeocoder('uz-Latn'), false);
  assert.equal(needsGeocoder('uz-Cyrl'), false);
  assert.equal(needsGeocoder('ru'), true);
  assert.equal(needsGeocoder('kk'), true);
});

test('throttle allows one request per second', () => {
  let now = 10_000;
  const throttle = createThrottle(1000, () => now);
  assert.equal(throttle(), 0);
  assert.equal(throttle(), 1000);
  assert.equal(throttle(), 2000);
  now += 5000;
  assert.equal(throttle(), 0);
});

test('plain address keeps the map service words in order', () => {
  assert.equal(formatPlainAddress({ city: 'Самарканд', suburb: 'Багишамал', road: 'улица Амира Темура', country: 'Узбекистан', country_code: 'uz' }), 'Самарканд, Багишамал, улица Амира Темура');
  assert.equal(formatPlainAddress({ state: 'Самаркандская область', county: 'Пастдаргомский район' }), 'Пастдаргомский район, Самаркандская область');
  assert.equal(formatPlainAddress({}), '');
});
