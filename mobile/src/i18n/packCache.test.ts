import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TranslationEngine } from './engine';
import { cacheToSave, seedCache } from './packCache';

test('a string in the bundled pack is never fetched', async () => {
  const calls: string[][] = [];
  const engine = new TranslationEngine({
    target: 'kk',
    fetchBatch: async (texts) => { calls.push(texts); return texts.map((t) => `[kk] ${t}`); },
    initial: seedCache({ 'Yuk joylash': 'Жүк орналастыру' }, {}),
  });
  assert.equal(await engine.request('Yuk joylash'), 'Жүк орналастыру');
  assert.equal(engine.peek('Yuk joylash'), 'Жүк орналастыру');
  assert.equal(calls.length, 0);
});

test('the device cache sits on top of the pack', () => {
  assert.deepEqual(seedCache({ A1: 'pack', B1: 'pack' }, { B1: 'device', C1: 'device' }), { A1: 'pack', B1: 'device', C1: 'device' });
});

test('pack entries are not saved again on the device', () => {
  assert.deepEqual(cacheToSave({ A1: 'pack', B1: 'device', C1: 'new' }, { A1: 'pack', B1: 'pack' }), { B1: 'device', C1: 'new' });
});

test('a text queued before the language switch is answered from the new pack, not sent', async () => {
  const calls: string[][] = [];
  const engine = new TranslationEngine({
    target: 'uz',
    fetchBatch: async (texts) => { calls.push(texts); return texts.map((t) => `[x] ${t}`); },
  });
  const pending = engine.request('Menyu');
  engine.setTarget('kk', { Menyu: 'Мәзір' });
  assert.equal(await pending, 'Мәзір');
  assert.equal(calls.length, 0);
});
