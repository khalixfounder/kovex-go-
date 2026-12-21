#!/usr/bin/env node
// Moves Text, TextInput, Pressable and Alert imports from 'react-native' to src/i18n,
// so every screen's text goes through the translator, and wraps window.confirm(x)
// as window.confirm(peekTranslation(x)). Safe to run again on new files.
// Usage: node scripts/use-i18n-components.mjs   (from mobile/)
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const i18nDir = join(root, 'src', 'i18n');
const MOVED = new Set(['Text', 'TextInput', 'Pressable', 'Alert']);
// webAlert.ts patches React Native's own Alert for the browser; it must keep that one.
const SKIP = [join(root, 'src', 'utils', 'webAlert.ts')];

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return path === i18nDir || name === 'node_modules' ? [] : files(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });
}

function i18nPath(file) {
  const rel = relative(dirname(file), i18nDir).split(sep).join('/');
  return rel.startsWith('.') ? rel : `./${rel}`;
}

/** Adds names to an existing import from `from`, or a new import after the react-native one. */
function addImport(source, names, from, afterIndex) {
  const existing = new RegExp(`import \\{([^}]*)\\} from '${from.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}';`);
  const match = existing.exec(source);
  if (match) {
    const have = match[1].split(',').map((n) => n.trim()).filter(Boolean);
    const merged = [...new Set([...have, ...names])].sort((a, b) => a.localeCompare(b));
    return source.slice(0, match.index) + `import { ${merged.join(', ')} } from '${from}';` + source.slice(match.index + match[0].length);
  }
  const line = `\nimport { ${[...names].sort((a, b) => a.localeCompare(b)).join(', ')} } from '${from}';`;
  return source.slice(0, afterIndex) + line + source.slice(afterIndex);
}

/** window.confirm(x) → window.confirm(peekTranslation(x)), matching parentheses. */
function wrapConfirms(source) {
  let out = '';
  let index = 0;
  let changed = false;
  const marker = 'window.confirm(';
  for (;;) {
    const at = source.indexOf(marker, index);
    if (at === -1) break;
    const open = at + marker.length;
    if (source.startsWith('peekTranslation(', open)) { out += source.slice(index, open); index = open; continue; }
    let depth = 1;
    let i = open;
    while (i < source.length && depth > 0) {
      if (source[i] === '(') depth += 1;
      else if (source[i] === ')') depth -= 1;
      i += 1;
    }
    const arg = source.slice(open, i - 1);
    out += source.slice(index, open) + `peekTranslation(${arg})`;
    index = i - 1;
    changed = true;
  }
  return { source: out + source.slice(index), changed };
}

const changedFiles = [];
for (const file of [...files(join(root, 'src')), join(root, 'App.tsx')]) {
  if (SKIP.includes(file)) continue;
  let source = readFileSync(file, 'utf8');
  const before = source;
  const from = i18nPath(file);
  const rn = /import\s*\{([^}]*)\}\s*from\s*'react-native';/.exec(source);
  if (rn) {
    const names = rn[1].split(',').map((n) => n.trim()).filter(Boolean);
    const moved = names.filter((n) => !n.startsWith('type ') && MOVED.has(n.split(/\s+as\s+/)[0]));
    if (moved.length) {
      const kept = names.filter((n) => !moved.includes(n));
      const replacement = kept.length ? `import { ${kept.join(', ')} } from 'react-native';` : '';
      source = source.slice(0, rn.index) + replacement + source.slice(rn.index + rn[0].length);
      source = addImport(source, moved, from, rn.index + replacement.length);
      if (!replacement) source = source.replace(/^\n/, '');
    }
  }
  const wrapped = wrapConfirms(source);
  if (wrapped.changed) source = addImport(wrapped.source, ['peekTranslation'], from, source.indexOf('\n', source.lastIndexOf('\nimport ') + 1));
  if (source !== before) {
    writeFileSync(file, source);
    changedFiles.push(relative(root, file));
  }
}
console.log(`${changedFiles.length} files changed`);
for (const file of changedFiles) console.log(`  ${file}`);
