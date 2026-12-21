import { test } from 'node:test';
import assert from 'node:assert/strict';
import { needsSpokenTranslation, speechTag, voiceCopyLanguage } from './speech';

test('speech tags for every app language', () => {
  assert.equal(speechTag('kk'), 'kk-KZ');
  assert.equal(speechTag('ky'), 'ky-KG');
  assert.equal(speechTag('tk'), 'tk-TM');
  assert.equal(speechTag('tr'), 'tr-TR');
  assert.equal(speechTag('az'), 'az-AZ');
  assert.equal(speechTag('tj'), 'tg-TJ');
  assert.equal(speechTag('uz-Cyrl'), 'uz-UZ');
  assert.equal(speechTag('ru'), 'ru-RU');
});

test('spoken copy starts from the language the reader knows best', () => {
  assert.equal(voiceCopyLanguage('kk'), 'ru');
  assert.equal(voiceCopyLanguage('ky'), 'ru');
  assert.equal(voiceCopyLanguage('tj'), 'ru');
  assert.equal(voiceCopyLanguage('tr'), 'en');
  assert.equal(voiceCopyLanguage('uz-Cyrl'), 'uz');
});

test('only languages without hand-written voice copy are translated', () => {
  for (const l of ['uz-Latn', 'uz-Cyrl', 'ru', 'en'] as const) assert.equal(needsSpokenTranslation(l), false, l);
  for (const l of ['tj', 'kk', 'ky', 'tk', 'tr', 'az'] as const) assert.equal(needsSpokenTranslation(l), true, l);
});
