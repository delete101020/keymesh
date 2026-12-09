// KM-015 NFR01 AC26: contrast of every registered theme, both modes, from the theme's own tokens, no screenshot.
// A translucent surface is laid over EACH colour of the scene at full strength (the blur only mixes those
// colours, so it is left out), and the worst result counts. Text needs 4.5:1; focus ring and input border 3:1
// against what they sit on. The same pairs are checked with the opaque surface used where the browser cannot
// blur (NFR09, AC33). Replaces KM-003 AC51, which read hex pairs from one block of styles.css.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isNode, readRepoFile } from '../testkit/helpers.js';

const skip = isNode ? false : 'reads the theme files through node:fs';

// ---- colour maths ------------------------------------------------------------------------------------
export function parseColor(v) {
  v = v.trim().toLowerCase();
  if (v === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  let m = /^#([0-9a-f]{3,8})$/.exec(v);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
  }
  m = /^rgba?\(([^)]+)\)$/.exec(v);
  if (m) {
    const [r, g, b, a = '1'] = m[1].split(/[\s,/]+/).filter(Boolean);
    return { r: +r, g: +g, b: +b, a: a.endsWith('%') ? parseFloat(a) / 100 : +a };
  }
  return null;
}

const over = (top, bottom) => ({
  r: top.r * top.a + bottom.r * (1 - top.a),
  g: top.g * top.a + bottom.g * (1 - top.a),
  b: top.b * top.a + bottom.b * (1 - top.a),
  a: 1,
});

function luminance({ r, g, b }) {
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// ---- reading themes ----------------------------------------------------------------------------------
export function themeLinks(html) {
  return [...html.matchAll(/<link [^>]*data-theme-id="([^"]+)"[^>]*>/g)].map((m) => ({ id: m[1], href: /href="([^"]+)"/.exec(m[0])[1] }));
}

export function tokenBlocks(css, id) {
  const out = {};
  for (const mode of ['dark', 'light']) {
    const re = new RegExp(`\\[data-theme="${id}"\\]\\[data-mode="${mode}"\\]\\{([^}]*)\\}`);
    const m = re.exec(css);
    out[mode] = m ? Object.fromEntries([...m[1].matchAll(/--([\w-]+):([^;]+);?/g)].map((x) => [x[1], x[2].trim()])) : null;
  }
  return out;
}

// Every token a theme must define; styles.css uses nothing else for colour.
export const REQUIRED = ['chrome', 'bg', 'surface', 'surface-solid', 'scrim', 'sub', 'sel', 'pill', 'glass-line', 'hi', 'sh', 'line',
  'field-line', 'focus', 'text', 'muted', 'accent', 'accent-text', 'info', 'ok', 'warn', 'danger', 'warn-bg', 'danger-bg', 'chip',
  'chip-text', 'shared', 'shared-text', 'env-gray', 'env-red', 'env-orange', 'env-green', 'env-blue', 'env-purple'];

// ---- what sits on what ---------------------------------------------------------------------------------
// A ground is a stack of tokens, bottom first. SCENE stands for every colour of the scene in turn.
const GROUNDS = {
  panel: ['SCENE', 'surface'],
  sub: ['SCENE', 'surface', 'sub'],
  sel: ['SCENE', 'surface', 'sel'],
  pill: ['SCENE', 'surface', 'pill'],
  chip: ['SCENE', 'surface', 'chip'],
  'warn-bg': ['SCENE', 'surface', 'warn-bg'],
  'danger-bg': ['SCENE', 'surface', 'danger-bg'],
  shared: ['SCENE', 'surface', 'shared'],
  dialog: ['SCENE', 'scrim', 'surface'],
  'dialog-on-panel': ['SCENE', 'surface', 'scrim', 'surface'],
  'dialog-sub': ['SCENE', 'scrim', 'surface', 'sub'],
  'dialog-sel': ['SCENE', 'scrim', 'surface', 'sel'],
  'dialog-pill': ['SCENE', 'scrim', 'surface', 'pill'],
  toast: ['surface-solid', 'text'],
  'toast-warn': ['surface-solid', 'warn-bg'],
  'toast-danger': ['surface-solid', 'danger-bg'],
  accent: ['accent'],
  'danger-fill': ['danger'],
};
const STATUS = ['info', 'ok', 'warn', 'danger'];
const ENVS = ['env-gray', 'env-red', 'env-orange', 'env-green', 'env-blue', 'env-purple'];
const BASE = ['panel', 'sub', 'sel', 'dialog', 'dialog-on-panel', 'dialog-sub', 'dialog-sel'];
export const TEXT_PAIRS = [
  ...['text', 'muted', 'accent', ...STATUS].flatMap((fg) => BASE.map((g) => [fg, g])),
  ...['text', 'muted'].map((fg) => [fg, 'pill']),
  ...ENVS.flatMap((fg) => ['panel', 'sub', 'sel', 'pill', 'dialog', 'dialog-sub', 'dialog-pill'].map((g) => [fg, g])),
  ['chip-text', 'chip'], ['warn', 'warn-bg'], ['danger', 'danger-bg'], ['shared-text', 'shared'], ['shared-text', 'panel'],
  ['bg', 'toast'], ['warn', 'toast-warn'], ['danger', 'toast-danger'], ['accent-text', 'accent'], ['bg', 'danger-fill'],
];
// Focus ring and input border, 3:1 against the ground beside them.
export const LINE_PAIRS = [
  ...['panel', 'sub', 'sel', 'dialog', 'dialog-sub'].map((g) => ['focus', g]),
  ...['panel', 'sub', 'dialog', 'dialog-sub'].map((g) => ['field-line', g]),
];

function grounds(tokens, stack) {
  const scene = Object.entries(tokens).filter(([k]) => k.startsWith('scene-')).map(([k, v]) => [k, parseColor(v)]).filter(([, c]) => c && c.a > 0);
  const bottoms = stack[0] === 'SCENE' ? scene.map(([k, c]) => [k, { ...c, a: 1 }]) : [[stack[0], parseColor(tokens[stack[0]])]];
  return bottoms.map(([name, base]) => {
    let c = { ...base, a: 1 };
    for (const t of stack.slice(1)) c = over(parseColor(tokens[t]), c);
    return [name, c];
  });
}

// Returns every pair under its threshold, as text naming the pair; empty when the theme passes.
export function checkTokens(tokens, { solid = false } = {}) {
  const t = solid ? { ...tokens, surface: tokens['surface-solid'] } : tokens;
  const fails = [];
  const run = (pairs, min) => {
    for (const [fg, g] of pairs) {
      for (const [where, ground] of grounds(t, GROUNDS[g])) {
        const c = contrast(over(parseColor(t[fg]), ground), ground);
        if (c < min) fails.push(`${fg} on ${g} over ${where}: ${c.toFixed(2)} < ${min}`);
      }
    }
  };
  run(TEXT_PAIRS, 4.5);
  run(LINE_PAIRS, 3);
  return fails;
}

async function registered() {
  const html = await readRepoFile('src/public/index.html');
  const out = [];
  for (const { id, href } of themeLinks(html)) out.push({ id, href, css: await readRepoFile(`src/public/${href}`) });
  return out;
}

test('KM-015 AC26 NFR01 FR09 every registered theme reaches 4.5:1 for text and 3:1 for focus and input borders, both modes', { skip }, async () => {
  const themes = await registered();
  assert.ok(themes.some((t) => t.id === 'galaxy'), 'Ngân hà is registered');
  for (const { id, css } of themes) {
    const blocks = tokenBlocks(css, id);
    for (const mode of ['dark', 'light']) {
      const tokens = blocks[mode];
      assert.ok(tokens, `${id}: has a ${mode} block`);
      for (const name of REQUIRED) assert.ok(tokens[name] !== undefined, `${id} ${mode}: --${name}`);
      for (const [k, v] of Object.entries(tokens)) if (k !== 'chrome' && (REQUIRED.includes(k) || k.startsWith('scene-'))) assert.ok(parseColor(v), `${id} ${mode}: --${k} is a plain colour`);
      assert.equal(parseColor(tokens.accent).a, 1, `${id} ${mode}: --accent is opaque`);
      assert.equal(parseColor(tokens['surface-solid']).a, 1, `${id} ${mode}: --surface-solid is opaque`);
      assert.deepEqual(checkTokens(tokens), [], `${id} ${mode}`);
      assert.deepEqual(checkTokens(tokens, { solid: true }), [], `${id} ${mode}, no blur`);
    }
  }
});

test('KM-015 AC24 FR20 every theme has the six env colours of KM-003 FR18 in both modes', { skip }, async () => {
  for (const { id, css } of await registered()) {
    for (const [mode, tokens] of Object.entries(tokenBlocks(css, id))) {
      for (const env of ENVS) assert.ok(parseColor(tokens[env] ?? ''), `${id} ${mode}: --${env}`);
    }
  }
});

test('KM-015 NFR01 the scene draws only with --scene-* tokens, so the list above is every colour behind a surface', { skip }, async () => {
  for (const { id, css } of await registered()) {
    const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].includes('#scene'));
    for (const [, selector, body] of rules) {
      assert.doesNotMatch(body, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|\b(white|black)\b/i, `${id}: ${selector.trim()} uses a literal colour`);
      for (const m of body.matchAll(/var\(--([\w-]+)/g)) assert.match(m[1], /^scene-/, `${id}: ${selector.trim()} uses --${m[1]}`);
    }
  }
});

test('KM-015 AC26 the check fails, naming the pair, when one token drops under its threshold', { skip }, async () => {
  const [galaxy] = await registered();
  const dark = tokenBlocks(galaxy.css, galaxy.id).dark;
  const fails = checkTokens({ ...dark, muted: '#55526a' });
  assert.ok(fails.length > 0);
  assert.ok(fails.every((f) => f.startsWith('muted on ')), fails.join('\n'));
  assert.ok(fails.some((f) => f.startsWith('muted on panel over scene-')));
  const border = checkTokens({ ...dark, 'field-line': 'rgba(214,216,236,.2)' });
  assert.ok(border.some((f) => f.startsWith('field-line on sub')), border.join('\n'));
});
