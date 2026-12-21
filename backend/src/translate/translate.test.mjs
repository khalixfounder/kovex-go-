import { test } from 'node:test';
import assert from 'node:assert/strict';
import { needsTranslation, protect, unprotect } from './protect.mjs';
import { createTranslateService } from './service.mjs';
import { applyGlossary } from './glossary.mjs';
import { createAppServer } from '../server.mjs';

// Upper-cases everything outside the notranslate spans, like a "translation".
const span = /(<span class="notranslate">⟦\d+⟧<\/span>)/;
const upper = (masked) => masked.split(span).map((part) => (span.test(part) ? part : part.toUpperCase())).join('');
function fakeProvider() {
  const calls = [];
  const provider = async (masked, target) => {
    calls.push({ masked: [...masked], target });
    return masked.map((m) => ({ text: upper(m), source: 'uz' }));
  };
  return { provider, calls };
}

test('protect round-trips numbers inside sentences', () => {
  const s = 'Narx: $3 200, tel +998 90 123 45 67, 20 t, 20.12.2026 14:05, FTL';
  const { masked, tokens } = protect(s);
  for (const t of ['$3 200', '+998 90 123 45 67', '20 t', '20.12.2026', '14:05', 'FTL']) assert.ok(tokens.includes(t), t);
  assert.equal(unprotect(masked, tokens), s);
});

test('protect keeps money, units and brand words', () => {
  const s = '1 400 USD · 3 000 000 UZS · 12 m³ · +4 °C · 30s · KoveX Go · WhatsApp & SMS <ok>';
  const { masked, tokens } = protect(s);
  for (const t of ['1 400 USD', '3 000 000 UZS', '12 m³', '+4 °C', '30s', 'KoveX Go', 'WhatsApp', 'SMS']) assert.ok(tokens.includes(t), t);
  assert.ok(!masked.includes('<ok>'), 'the rest is HTML-escaped');
  assert.equal(unprotect(masked, tokens), s);
});

test('protect leaves words with digits-like letters alone', () => {
  const { tokens } = protect('Toshkent tumani, Sergeli');
  assert.deepEqual(tokens, []);
});

test('needsTranslation', () => {
  assert.equal(needsTranslation('$1 400'), false);
  assert.equal(needsTranslation('20 t · 12 m³'), false);
  assert.equal(needsTranslation('14:05 — 20.12.2026'), false);
  assert.equal(needsTranslation('Bron qilish'), true);
  assert.equal(needsTranslation('SOS'), false);
  for (const code of ['UZS', 'USD', 'RUB', 'TJS', 'KZT', 'EUR']) assert.equal(needsTranslation(code), false, code);
});

test('unprotect decodes entities and drops stray tags', () => {
  assert.equal(unprotect('Tom &amp; Jerry <b>ok</b>', []), 'Tom & Jerry ok');
  assert.equal(unprotect('&#39;a&#x27; &quot;b&quot; &lt;c&gt;', []), '\'a\' "b" <c>');
});

test('unprotect survives a provider that rewrites the span', () => {
  const { masked, tokens } = protect('Narx $3 200');
  const rewritten = masked.replace('<span class="notranslate">', '<span class = "notranslate" >').replace('Narx', 'Цена');
  assert.equal(unprotect(rewritten, tokens), 'Цена $3 200');
});

test('service skips, caches and keeps order', async () => {
  const { provider, calls } = fakeProvider();
  const service = createTranslateService({ provider });
  const out = await service.translate(['Yuk tayyor', '$5', 'Yuk tayyor'], 'ru');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].masked.length, 1);
  assert.deepEqual(out.map((o) => o.text), ['YUK TAYYOR', '$5', 'YUK TAYYOR']);
  assert.equal(out[0].source, 'uz');
  const again = await service.translate(['Yuk tayyor'], 'ru');
  assert.equal(calls.length, 1, 'served from cache');
  assert.equal(again[0].text, 'YUK TAYYOR');
  await service.translate(['Yuk tayyor'], 'en');
  assert.equal(calls.length, 2, 'cache is per target');
});

test('glossary wins over the provider', async () => {
  const { provider, calls } = fakeProvider();
  const service = createTranslateService({ provider });
  const [out] = await service.translate(['Tent · 20 t'], 'ru');
  assert.equal(out.text, 'Тент · 20 t');
  assert.equal(calls.length, 0, 'nothing left for the provider');
  const [mixed] = await service.translate(['Haydovchi keldi'], 'ru');
  assert.equal(mixed.text, 'Водитель KELDI');
});

test('applyGlossary matches whole words, longest first, any case', () => {
  const g = applyGlossary('Bron qilish va bron', 'en');
  assert.deepEqual(g.tokens, ['Book', 'booking']);
  assert.equal(applyGlossary('Tentli', 'ru').tokens.length, 0, 'not inside a longer word');
});

test('route validates input', async () => {
  const { provider } = fakeProvider();
  const server = createAppServer({ translateService: createTranslateService({ provider }), translateProviderName: 'fake' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body) => fetch(`${base}/api/translate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  try {
    assert.equal((await post({ texts: 'x', target: 'ru' })).status, 400);
    assert.equal((await post({ texts: Array(51).fill('a'), target: 'ru' })).status, 400);
    assert.equal((await post({ texts: ['a'], target: 'xx' })).status, 400);
    assert.equal((await post({ texts: ['a'.repeat(5001)], target: 'ru' })).status, 400);
    assert.equal((await post({ texts: Array(5).fill('a'.repeat(4500)), target: 'ru' })).status, 400);
    const ok = await post({ texts: ['Yuk tayyor', '$3 200'], target: 'ru' });
    assert.equal(ok.status, 200);
    const body = await ok.json();
    assert.deepEqual(body.translations, ['YUK TAYYOR', '$3 200']);
    assert.equal(body.sources.length, 2);
    const health = await (await fetch(`${base}/health`)).json();
    assert.equal(health.translateProvider, 'fake');
  } finally {
    server.close();
  }
});

test('route answers 503 without a provider', async () => {
  const server = createAppServer({ translateService: null, translateProviderName: null });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/translate`, { method: 'POST', body: JSON.stringify({ texts: ['a'], target: 'ru' }) });
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { error: 'Translation not configured' });
  } finally {
    server.close();
  }
});
