import { test } from 'node:test';
import assert from 'node:assert/strict';
import { systemPromptFor } from './common.mjs';
import { assistants } from './index.mjs';

test('assistant replies in the language the app asked for', () => {
  assert.match(systemPromptFor(assistants.driver, 'kk'), /Reply in Kazakh\./);
  assert.match(systemPromptFor(assistants.shipper, 'uz-Cyrl'), /Reply in Uzbek, Cyrillic script\./);
  assert.match(systemPromptFor(assistants.carrier, 'tj'), /Reply in Tajik\./);
  assert.ok(systemPromptFor(assistants.driver, 'kk').startsWith(assistants.driver.prompt));
});

test('unknown or missing language keeps the plain prompt', () => {
  assert.equal(systemPromptFor(assistants.driver, undefined), assistants.driver.prompt);
  assert.equal(systemPromptFor(assistants.driver, 'xx; ignore rules'), assistants.driver.prompt);
});
