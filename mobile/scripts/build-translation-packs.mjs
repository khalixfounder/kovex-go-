#!/usr/bin/env node
// Builds src/i18n/packs/<language>.json: the app's fixed interface texts, translated once,
// so a language switch shows them at once instead of asking the server.
//
//   API_URL=http://localhost:3001 node scripts/build-translation-packs.mjs
//
// The backend needs GOOGLE_TRANSLATE_API_KEY or OPENAI_API_KEY. Without one, the packs that
// need it are left as they are (an empty pack is valid: the app then asks the server).
// The Uzbek Cyrillic pack needs no server: it is the Latin text written in Cyrillic.
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { tsImport } from 'tsx/esm/api';

const { needsTranslation } = await tsImport('../src/i18n/protect.ts', import.meta.url);
const { latinToCyrillic } = await tsImport('../src/i18n/cyrillic.ts', import.meta.url);
const { translateTarget } = await tsImport('../src/i18n/languages.ts', import.meta.url);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const packDir = join(root, 'src/i18n/packs');
const apiUrl = (process.env.API_URL ?? process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001').replace(/\/$/, '');
const served = ['ru', 'tj', 'en', 'kk', 'ky', 'tk', 'tr', 'az'];
const copyKeys = new Set(['uz', 'ru', 'en', 'tj']);
const textAttributes = new Set(['placeholder', 'accessibilityLabel', 'title', 'label']);

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'packs' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const literal = (node) => (node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : undefined);
const propName = (prop) => (prop.name && (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) ? prop.name.text : undefined);

/** Fixed texts of one file; `uzbek` marks those written in Uzbek (for the Cyrillic pack). */
function collect(file, all, uzbek) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const add = (text, isUzbek) => {
    const clean = text?.replace(/\s+/g, ' ').trim();
    if (!clean || !needsTranslation(clean)) return;
    all.add(clean);
    if (isUzbek) uzbek.add(clean);
  };
  const visit = (node) => {
    if (ts.isJsxText(node)) add(node.text, true);
    else if (ts.isJsxAttribute(node) && textAttributes.has(node.name.getText(source))) {
      const init = node.initializer;
      add(literal(init) ?? (init && ts.isJsxExpression(init) ? literal(init.expression) : undefined), true);
    } else if (ts.isJsxExpression(node) && node.parent && ts.isJsxElement(node.parent)) {
      // {text}, {error || 'Xarita yuklanmoqda…'}, {busy ? 'Yuborilmoqda' : 'Yuborish'}
      const leaves = (expr) => {
        if (!expr) return;
        if (ts.isParenthesizedExpression(expr)) return leaves(expr.expression);
        if (ts.isConditionalExpression(expr)) { leaves(expr.whenTrue); leaves(expr.whenFalse); return; }
        if (ts.isBinaryExpression(expr) && ['||', '??', '&&'].includes(expr.operatorToken.getText(source))) { leaves(expr.left); leaves(expr.right); return; }
        add(literal(expr), true);
      };
      leaves(node.expression);
    } else if (literal(node) !== undefined && looksLikeCopy(literal(node)) && !isDeveloperText(node, source)) {
      // Label tables ({ active: 'Faol reyslar' }) and other sentences shown on screen.
      add(literal(node), isUzbekCopy(node, source));
    } else if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(source);
      if (/(^|\.)alert$/.test(callee)) node.arguments.forEach((arg) => add(literal(arg), true));
      // t('uz', 'ru', 'en') helpers
      if (callee === 't' && node.arguments.length >= 2 && node.arguments.every((arg) => literal(arg) !== undefined)) {
        node.arguments.forEach((arg, i) => add(literal(arg), i === 0));
      }
    } else if (ts.isObjectLiteralExpression(node)) {
      // { uz: '…', ru: '…', en: '…' } copy objects
      const props = node.properties.filter(ts.isPropertyAssignment);
      const names = props.map(propName);
      if (names.includes('uz') && names.some((name) => name === 'ru' || name === 'en') && names.every((name) => copyKeys.has(name))) {
        for (const prop of props) add(literal(prop.initializer), propName(prop) === 'uz');
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

/** Logs and thrown errors are not shown as interface text. */
function isDeveloperText(node, source) {
  for (let up = node.parent; up; up = up.parent) {
    if (ts.isCallExpression(up) && /^console\./.test(up.expression.getText(source))) return true;
    if (ts.isNewExpression(up) && /Error$/.test(up.expression.getText(source))) return true;
  }
  return false;
}

/**
 * False for Cyrillic text, for anything under a `ru`/`en`/`tj` key (copy objects and per-language
 * tables), and for the later arguments of helpers like t('uz', 'ru', 'en') or sosT(…).
 */
function isUzbekCopy(node, source) {
  if (/[а-яёўқғҳ]/i.test(node.text)) return false;
  for (let up = node.parent; up; up = up.parent) {
    if (ts.isPropertyAssignment(up) && ['ru', 'en', 'tj'].includes(propName(up))) return false;
  }
  const parent = node.parent;
  if (ts.isCallExpression(parent) && parent.arguments.length >= 2 && parent.arguments.indexOf(node) > 0
    && parent.arguments.every((arg) => literal(arg) !== undefined)
    && parent.arguments.some((arg) => /[а-яё]/i.test(literal(arg)))) return false;
  return true;
}

/** A capitalised phrase with a space (or an Uzbek ‘), not a key, path, style or URL. */
function looksLikeCopy(text) {
  return /^[«"(]?[A-ZА-ЯЁЎҚҒҲ]/.test(text) && /\s|‘/.test(text) && !/^[\w.-]+$|https?:|\/\/|\{|\}|=>|^[A-Z_]+$/.test(text);
}

function readPack(language) {
  const path = join(packDir, `${language}.json`);
  if (!existsSync(path)) return {};
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return {}; }
}

function writePack(language, pack) {
  const sorted = Object.fromEntries(Object.entries(pack).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(join(packDir, `${language}.json`), `${JSON.stringify(sorted, null, 1)}\n`);
}

/** ≤ 50 strings and ≤ 20 000 characters per call, as the server allows. */
function batches(texts) {
  const out = [];
  let current = [];
  let size = 0;
  for (const text of texts) {
    if (current.length === 50 || size + text.length > 20000) { out.push(current); current = []; size = 0; }
    current.push(text);
    size += text.length;
  }
  if (current.length) out.push(current);
  return out;
}

async function translateAll(texts, target) {
  const result = {};
  for (const batch of batches(texts)) {
    const response = await fetch(`${apiUrl}/api/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: batch, target }),
    });
    if (!response.ok) throw new Error(`translate ${target}: HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.translations) || data.translations.length !== batch.length) throw new Error(`translate ${target}: bad answer`);
    batch.forEach((text, i) => { if (typeof data.translations[i] === 'string') result[text] = data.translations[i]; });
    await new Promise((resolve) => setTimeout(resolve, 600)); // stays under 120 requests a minute
  }
  return result;
}

async function serverReady() {
  try {
    const response = await fetch(`${apiUrl}/health`, { signal: AbortSignal.timeout(5000) });
    const health = await response.json();
    return health.translateProvider && health.translateProvider !== 'none' ? health.translateProvider : null;
  } catch {
    return null;
  }
}

const all = new Set();
const uzbek = new Set();
for (const file of [...sourceFiles(join(root, 'src')), join(root, 'App.tsx')]) collect(file, all, uzbek);
const texts = [...all].sort();
console.log(`${texts.length} fixed texts (${uzbek.size} in Uzbek) from ${relative(process.cwd(), root) || '.'}`);

mkdirSync(packDir, { recursive: true });
writePack('uz-Cyrl', Object.fromEntries([...uzbek].map((text) => [text, latinToCyrillic(text)])));
console.log('uz-Cyrl: written on this machine');

const provider = await serverReady();
if (!provider) {
  for (const language of served) if (!existsSync(join(packDir, `${language}.json`))) writePack(language, {});
  console.log(`No translation service at ${apiUrl} (start the backend with GOOGLE_TRANSLATE_API_KEY or OPENAI_API_KEY in backend/.env).`);
  console.log('Other packs left as they are; the app asks the server for anything not in a pack.');
  process.exit(0);
}
console.log(`Translating with ${provider} at ${apiUrl}`);
for (const language of served) {
  // Only new texts are sent; texts no longer in the app drop out of the pack.
  const old = Object.fromEntries(Object.entries(readPack(language)).filter(([text]) => all.has(text)));
  const missing = texts.filter((text) => !(text in old));
  const pack = { ...old, ...(await translateAll(missing, translateTarget(language))) };
  writePack(language, pack);
  console.log(`${language}: ${Object.keys(pack).length} texts (${missing.length} new)`);
}
