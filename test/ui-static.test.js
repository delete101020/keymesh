// Scans the served files for what docs/04 and FR47 forbid. Works on source text, so it runs anywhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isNode, readRepoFile } from '../testkit/helpers.js';

const skip = isNode ? false : 'reads the file list through node:fs';

async function publicFiles() {
  const { readdir } = await import('node:fs/promises');
  const { fileURLToPath } = await import('node:url');
  const root = fileURLToPath(new URL('../src/public/', import.meta.url));
  const names = await readdir(root, { recursive: true });
  return names.filter((n) => /\.(js|css|html)$/.test(n)).map((n) => n.replaceAll('\\', '/'));
}

async function sources(filter) {
  const out = [];
  for (const n of (await publicFiles()).filter(filter)) out.push({ name: n, text: await readRepoFile(`src/public/${n}`) });
  return out;
}

const ownJs = (n) => n.endsWith('.js') && !n.endsWith('wordlist.js') && !n.startsWith('js/core/');

test('KM-003 NFR01 NFR05 no markup injection, eval, inline handlers or console in client code', { skip }, async () => {
  const banned = [/\.innerHTML/, /\.outerHTML/, /insertAdjacentHTML/, /document\.write/, /\beval\s*\(/, /new Function/, /\bconsole\./, /setAttribute\(\s*['"](style|on\w+)/];
  for (const { name, text } of await sources(ownJs)) {
    for (const re of banned) assert.doesNotMatch(text, re, `${name}: ${re}`);
  }
});

test('KM-003 NFR01 index.html has no inline script, style, handlers or external URL', { skip }, async () => {
  const html = await readRepoFile('src/public/index.html');
  assert.doesNotMatch(html, /<style/i);
  assert.doesNotMatch(html, /\sstyle\s*=/i);
  assert.doesNotMatch(html, /\son\w+\s*=/i);
  assert.doesNotMatch(html, /https?:\/\//i);
  // KM-015: exactly two scripts, both files of this origin: the classic appearance-boot.js in <head>, which
  // must run before the body is drawn (docs/02), and the module that starts the app.
  const scripts = html.match(/<script[^>]*>/gi);
  assert.deepEqual(scripts, ['<script src="js/appearance-boot.js">', '<script type="module" src="js/ui/shell.js">']);
  assert.ok(html.indexOf('appearance-boot.js') < html.indexOf('</head>'));
});

test('KM-004 the page opts out of browser translation, which would send what is on screen to a third party', { skip }, async () => {
  const html = await readRepoFile('src/public/index.html');
  assert.match(html, /<html[^>]*translate="no"/);
  assert.match(html, /<meta name="google" content="notranslate">/);
});

test('KM-003 NFR04 NFR06 only relative imports with .js, nothing loaded from another origin', { skip }, async () => {
  const urlAllowed = /www\.w3\.org\/2000\/svg|otpauth:|https?:\/\/127/;
  for (const { name, text } of await sources((n) => n.endsWith('.js') && !n.endsWith('wordlist.js'))) {
    for (const m of text.matchAll(/\bfrom\s+'([^']+)'|\bimport\s*\(\s*'([^']+)'/g)) {
      assert.match(m[1] ?? m[2], /^\.\.?\/.*\.js$/, name);
    }
    for (const m of text.matchAll(/https?:\/\/[^\s'"`)]+/g)) assert.match(m[0], urlAllowed, `${name}: ${m[0]}`);
  }
  // KM-015 FR10: the one url( allowed is the font shipped with the app, same origin.
  for (const { name, text } of await sources((n) => n.endsWith('.css'))) {
    assert.doesNotMatch(text, /@import/, name);
    for (const m of text.matchAll(/url\(([^)]*)\)/g)) assert.match(m[1], /^"(\.\.\/)?fonts\/[\w-]+\.woff2"$/, `${name}: ${m[0]}`);
  }
});

test('KM-003 NFR06 KM-005 NFR09 no third-party package except wrangler, pinned', { skip }, async () => {
  const pkg = JSON.parse(await readRepoFile('package.json'));
  assert.equal(Object.keys(pkg.dependencies ?? {}).length, 0);
  // The one exception of CLAUDE.md, from KM-005 on, pinned to an exact version (KM-005 NFR09).
  assert.deepEqual(Object.keys(pkg.devDependencies ?? {}), ['wrangler']);
  assert.match(pkg.devDependencies.wrangler, /^\d+\.\d+\.\d+$/);
});

test('KM-003 AC45 NFR01 the local server sends exactly the CSP of docs/04', { skip }, async () => {
  const { CSP } = await import('../testkit/serve.mjs');
  const docs = await readRepoFile('docs/04-security.md');
  assert.ok(docs.includes(`\`${CSP}\``));
});

// KM-015 AC31 NFR07: the CSP before this epic, and the one directive it adds.
const CSP_KM004 = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";

test('KM-015 AC31 NFR07 the CSP differs from the one before only by font-src \'self\'', { skip }, async () => {
  const { CSP } = await import('../testkit/serve.mjs');
  const parts = (s) => s.split(';').map((x) => x.trim());
  const added = parts(CSP).filter((p) => !parts(CSP_KM004).includes(p));
  const removed = parts(CSP_KM004).filter((p) => !parts(CSP).includes(p));
  assert.deepEqual(added, ["font-src 'self'"]);
  assert.deepEqual(removed, []);
});

test('KM-003 AC44 FR47 no out-of-scope feature appears in UI strings', { skip }, async () => {
  // KM-006 FR45 brought login, logout and sync into scope; the rest of the list stays.
  const banned = /thùng rác|backup|sao lưu|import\b|export\b|passkey|vân tay|đổi mật khẩu|chọn vault|\btag\b|\bthẻ\b/i;
  for (const { name, text } of await sources((n) => n.startsWith('js/ui/') || n === 'index.html')) {
    // Only string literals count; code comments and JS keywords like `import` do not.
    for (const m of text.matchAll(/'([^'\n]*)'|`([^`\n]*)`|>([^<\n]+)</g)) {
      const s = m[1] ?? m[2] ?? m[3];
      if (/^\.\.?\//.test(s)) continue;
      assert.doesNotMatch(s, banned, `${name}: ${s}`);
    }
  }
});

// KM-003 AC51 moved to test/theme-contrast.test.js (KM-015 NFR01): colours are theme tokens now, some of them
// translucent over a scene, so contrast is measured layer by layer there.
