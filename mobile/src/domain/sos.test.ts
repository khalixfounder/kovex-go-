import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  type SosContact,
  type SosEvent,
  addContact,
  appendEvent,
  buildSosMessage,
  isSosContact,
  isSosEvent,
  normalizePhone,
  removeContact,
  smsUrl,
  sosLang,
} from './sos';

test('normalizePhone', () => {
  assert.equal(normalizePhone('90 123-45-67'), '998901234567');
  assert.equal(normalizePhone('+998 90 123 45 67'), '998901234567');
  assert.equal(normalizePhone('998901234567'), '998901234567');
  assert.equal(normalizePhone('+7 701 123 4567'), '77011234567');
  assert.equal(normalizePhone('8 701 123 45 67'), '77011234567');
  assert.equal(normalizePhone('8 90 123 45 67'), '998901234567');
  assert.equal(normalizePhone('0 90 123 45 67'), '998901234567');
  assert.equal(normalizePhone('00998901234567'), '998901234567');
  assert.equal(normalizePhone('+998 90 123 45 6'), null);
  assert.equal(normalizePhone('+7 701 123 456'), null);
  assert.equal(normalizePhone('0123456789012'), null);
  assert.equal(normalizePhone('12345'), null);
  assert.equal(normalizePhone(''), null);
});

test('addContact', () => {
  const one = addContact([], { name: ' Onam ', phone: '90 123 45 67' });
  assert.deepEqual(one, { ok: true, list: [{ name: 'Onam', phone: '998901234567' }] });
  const list = (one as { list: SosContact[] }).list;
  assert.deepEqual(addContact(list, { name: '', phone: '911111111' }), { ok: false, error: 'name' });
  assert.deepEqual(addContact(list, { name: 'X', phone: '123' }), { ok: false, error: 'phone' });
  assert.deepEqual(addContact(list, { name: 'Ukam', phone: '+998901234567' }), { ok: false, error: 'duplicate' });
  const full = [{ name: 'A', phone: '998900000001' }, { name: 'B', phone: '998900000002' }, { name: 'C', phone: '998900000003' }];
  assert.deepEqual(addContact(full, { name: 'D', phone: '998900000004' }), { ok: false, error: 'full' });
  assert.deepEqual(removeContact(full, '998900000002').map((c) => c.name), ['A', 'C']);
});

test('message with position and trip', () => {
  const text = buildSosMessage({ name: 'Alisher', reason: 'crash', lang: 'uz', position: { latitude: 41.311081, longitude: 69.240562, accuracy: 12 }, tripRoute: 'Toshkent → Almati', at: new Date(2026, 11, 20, 14, 5) });
  assert.equal(text, 'SOS! Alisher yordam kerak. Avariya. Joylashuv: https://maps.google.com/?q=41.311081,69.240562. Reys: Toshkent → Almati. Vaqt: 20.12.2026 14:05');
});

test('message without position', () => {
  const text = buildSosMessage({ name: 'Alisher', reason: 'emergency', lang: 'uz', position: null, at: new Date(2026, 11, 20, 14, 5) });
  assert.equal(text, 'SOS! Alisher yordam kerak. Favqulodda holat. Joylashuv: aniqlanmadi. Vaqt: 20.12.2026 14:05');
  assert.match(buildSosMessage({ name: 'A', reason: 'medical', lang: 'ru', position: null, at: new Date() }), /^SOS! A нужна помощь\. Нужна медицинская помощь\. Местоположение: не определено\./);
});

test('smsUrl', () => {
  assert.equal(smsUrl(['998901234567', '77011234567'], 'a b', 'ios'), 'sms:+998901234567,+77011234567&body=a%20b');
  assert.equal(smsUrl(['998901234567'], 'a b', 'android'), 'sms:+998901234567?body=a%20b');
  assert.equal(smsUrl(['998901234567'], 'a b', 'web'), 'sms:+998901234567?body=a%20b');
});

test('appendEvent keeps newest 50, newest first', () => {
  const ev = (i: number): SosEvent => ({ id: String(i), at: new Date(2026, 0, 1, 0, i).toISOString(), reason: 'emergency', position: null });
  let log: SosEvent[] = [];
  for (let i = 0; i < 55; i += 1) log = appendEvent(log, ev(i));
  assert.equal(log.length, 50);
  assert.equal(log[0].id, '54');
  assert.equal(log[49].id, '5');
});

test('validators', () => {
  assert.equal(isSosContact({ name: 'A', phone: '998901234567' }), true);
  assert.equal(isSosContact({ name: 'A' }), false);
  assert.equal(isSosEvent({ id: '1', at: 'x', reason: 'crash', position: null }), true);
  assert.equal(isSosEvent({ id: '1', at: 'x', reason: 'party', position: null }), false);
});

test('sosLang for the newer languages', () => {
  assert.equal(sosLang('kk'), 'ru');
  assert.equal(sosLang('ky'), 'ru');
  assert.equal(sosLang('tr'), 'en');
  assert.equal(sosLang('az'), 'en');
  assert.equal(sosLang('tk'), 'en');
  assert.equal(sosLang('uz-Cyrl'), 'uz');
});
