import { test } from 'node:test';
import assert from 'node:assert/strict';
import { latinToCyrillic, scriptOf, toScript } from './cyrillic';
import { deviceLanguageFrom, isLanguage, translateTarget } from './languages';

test('latinToCyrillic', () => {
  assert.equal(latinToCyrillic('O‘zbekiston, shahar, choy, yangi, ertaga'), 'Ўзбекистон, шаҳар, чой, янги, эртага');
  assert.equal(latinToCyrillic('FTL · 20 t'), 'FTL · 20 t');
  assert.equal(latinToCyrillic('G‘alla, yo‘l, yuk, Yangiyo‘l, ma’lumot'), 'Ғалла, йўл, юк, Янгийўл, маълумот');
  assert.equal(latinToCyrillic("o'rin, Ko'p, SHAHAR"), 'ўрин, Кўп, ШАҲАР');
  assert.equal(latinToCyrillic('Narx: $3 200, SMS orqali'), 'Нарх: $3 200, SMS орқали');
});

test('toScript keeps names readable', () => {
  assert.equal(toScript('Alisher', 'cyrillic', 'ru'), 'Алишер');
  assert.equal(toScript('Шахзод', 'latin', 'uz-Latn'), 'Shahzod');
  assert.equal(toScript('Shahzod', 'cyrillic', 'uz-Cyrl'), 'Шаҳзод');
  assert.equal(toScript('Alisher', 'latin', 'en'), 'Alisher', 'already in the script');
  assert.equal(scriptOf('kk'), 'cyrillic');
  assert.equal(scriptOf('tr'), 'latin');
  assert.equal(scriptOf('uz-Cyrl'), 'cyrillic');
});

test('isLanguage / translateTarget', () => {
  assert.equal(isLanguage('kk'), true);
  assert.equal(isLanguage('xx'), false);
  assert.equal(translateTarget('tj'), 'tg');
  assert.equal(translateTarget('uz-Cyrl'), 'uz');
  assert.equal(translateTarget('uz-Latn'), 'uz');
  assert.equal(translateTarget('az'), 'az');
});

test('deviceLanguage mapping', () => {
  assert.equal(deviceLanguageFrom('uz-Cyrl-UZ'), 'uz-Cyrl');
  assert.equal(deviceLanguageFrom('uz-UZ'), 'uz-Latn');
  assert.equal(deviceLanguageFrom('tg-TJ'), 'tj');
  assert.equal(deviceLanguageFrom('kk-KZ'), 'kk');
  assert.equal(deviceLanguageFrom('ru'), 'ru');
  assert.equal(deviceLanguageFrom('de-DE'), null);
  assert.equal(deviceLanguageFrom(undefined), null);
});
