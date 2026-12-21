import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBookingRequest, normalizePostedLoad } from '../shared/core';
import { isDealMessage } from '../shared/dealMessage';

const stored = { id: 'L1', origin: 'Москва', destination: 'Ташкент', cargo: 'Мука', price: '3000', createdAt: '2026-12-21T08:00:00.000Z' };

test('a load keeps the language it was written in', () => {
  assert.equal(normalizePostedLoad({ ...stored, lang: 'ru' }).lang, 'ru');
  assert.equal(normalizePostedLoad({ ...stored, lang: 'xx' }).lang, undefined);
  assert.equal(normalizePostedLoad(stored).lang, undefined);
});

test('bookings and chat messages accept a content language', () => {
  const booking = { id: 'b', loadId: 'L1', route: 'a → b', cargo: 'Мука', price: '1', carrierName: 'Ali', createdAt: 'x', status: 'requested' };
  assert.equal(isBookingRequest({ ...booking, lang: 'ru' }), true);
  assert.equal(isBookingRequest({ ...booking, lang: 42 }), false);
  const message = { id: 'm', from: '998', name: 'Ali', text: 'Салам', at: 'x' };
  assert.equal(isDealMessage({ ...message, lang: 'ru' }), true);
  assert.equal(isDealMessage({ ...message, lang: 'xx' }), false);
});
