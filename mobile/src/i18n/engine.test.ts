import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TranslationEngine } from './engine';
import { latinToCyrillic } from './cyrillic';

const tick = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));

function fake(map: (s: string) => string = (s) => `[kk] ${s}`) {
  const calls: string[][] = [];
  const fetchBatch = async (texts: string[]) => { calls.push([...texts]); return texts.map(map); };
  return { calls, fetchBatch };
}

test('batches and dedupes within a batch and across cache', async () => {
  const { calls, fetchBatch } = fake();
  const engine = new TranslationEngine({ target: 'kk', fetchBatch });
  const out = await Promise.all([engine.request('Ab'), engine.request('Bc'), engine.request('Ab')]);
  assert.deepEqual(out, ['[kk] Ab', '[kk] Bc', '[kk] Ab']);
  assert.deepEqual(calls, [['Ab', 'Bc']]);
  assert.equal(await engine.request('Ab'), '[kk] Ab');
  assert.equal(calls.length, 1);
  assert.equal(engine.peek('Bc'), '[kk] Bc');
});

test('splits a big batch at maxBatch', async () => {
  const { calls, fetchBatch } = fake();
  const engine = new TranslationEngine({ target: 'kk', fetchBatch, maxBatch: 2 });
  await Promise.all(['aa', 'bb', 'cc', 'dd', 'ee'].map((s) => engine.request(s)));
  assert.deepEqual(calls.map((c) => c.length), [2, 2, 1]);
});

test('no letters → no fetch', async () => {
  const { calls, fetchBatch } = fake();
  const engine = new TranslationEngine({ target: 'kk', fetchBatch });
  assert.equal(await engine.request('$1 400'), '$1 400');
  assert.equal(engine.peek('20 t · 12 m³'), '20 t · 12 m³');
  assert.equal(calls.length, 0);
});

test('failed batch resolves to the original and is retried later', async () => {
  let now = 1_000;
  let fail = true;
  const calls: string[][] = [];
  const engine = new TranslationEngine({
    target: 'kk',
    now: () => now,
    fetchBatch: async (texts) => { calls.push(texts); if (fail) throw new Error('offline'); return texts.map((s) => `[kk] ${s}`); },
  });
  assert.equal(await engine.request('Ab'), 'Ab');
  assert.equal(engine.peek('Ab'), undefined);
  assert.equal(await engine.request('Ab'), 'Ab', 'within 30 s: no new fetch');
  assert.equal(calls.length, 1);
  now += 30_001;
  fail = false;
  assert.equal(await engine.request('Ab'), '[kk] Ab');
  assert.equal(calls.length, 2);
});

test('results for an old target are ignored', async () => {
  let release: () => void = () => undefined;
  const engine = new TranslationEngine({
    target: 'kk',
    fetchBatch: (texts) => new Promise((resolve) => { release = () => resolve(texts.map((s) => `[kk] ${s}`)); }),
  });
  const pending = engine.request('Ab');
  await tick();
  engine.setTarget('ru');
  release();
  assert.equal(await pending, 'Ab', 'the waiter gets the original, not the old language');
  assert.equal(engine.peek('Ab'), undefined);
});

test('subscribers hear about new translations', async () => {
  const { fetchBatch } = fake();
  const engine = new TranslationEngine({ target: 'kk', fetchBatch });
  let heard = 0;
  const stop = engine.subscribe(() => { heard += 1; });
  await engine.request('Ab');
  assert.ok(heard >= 1);
  stop();
  engine.setTarget('ru');
  assert.ok(heard >= 1);
});

test('initial cache and persist', async () => {
  const saved: Record<string, string>[] = [];
  const { calls, fetchBatch } = fake();
  const engine = new TranslationEngine({ target: 'kk', fetchBatch, initial: { Salom: 'Сәлем' }, persist: (cache) => saved.push(cache) });
  assert.equal(engine.peek('Salom'), 'Сәлем');
  await engine.request('Yuk');
  assert.equal(calls.length, 1);
  await tick(20);
  assert.equal(saved.at(-1)?.Yuk, '[kk] Yuk');
});

test('postProcess runs on results', async () => {
  const engine = new TranslationEngine({ target: 'uz', fetchBatch: async (texts) => texts, postProcess: latinToCyrillic });
  assert.equal(await engine.request('salom'), 'салом');
});

test('a lone letter (avatar initial, map marker) is never sent', async () => {
  const { calls, fetchBatch } = fake();
  const engine = new TranslationEngine({ target: 'kk', fetchBatch });
  assert.equal(await engine.request('T'), 'T');
  assert.equal(await engine.request('A · 20 t'), 'A · 20 t');
  assert.equal(calls.length, 0);
});

test('currency codes are never sent', async () => {
  const { calls, fetchBatch } = fake();
  const engine = new TranslationEngine({ target: 'ru', fetchBatch });
  for (const code of ['UZS', 'USD', 'RUB', 'TJS', 'KZT', 'EUR']) assert.equal(await engine.request(code), code);
  assert.equal(calls.length, 0);
});
