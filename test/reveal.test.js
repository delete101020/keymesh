// KM-015 FR12 AC13: when a shown master password goes back to dots. A fake clock, document and window.
import test from 'node:test';
import assert from 'node:assert/strict';
import { REVEAL_MS, createReveal } from '../src/public/js/ui/reveal.js';

function setup({ inDialog = false } = {}) {
  let now = 0;
  const timers = new Map();
  let next = 1;
  const clock = {
    setTimer: (fn, ms) => { const id = next++; timers.set(id, { at: now + ms, fn }); return id; },
    clearTimer: (id) => timers.delete(id),
    advance: (ms) => {
      now += ms;
      for (const [id, t] of [...timers]) if (t.at <= now) { timers.delete(id); t.fn(); }
    },
  };
  const doc = new EventTarget();
  doc.visibilityState = 'visible';
  const win = new EventTarget();
  const form = new EventTarget();
  const dialog = new EventTarget();
  const input = { type: 'password', autocomplete: 'current-password', value: 'Mật khẩu ệ 123', isConnected: true, form, closest: (s) => (s === 'dialog' && inDialog ? dialog : null) };
  form.contains = (x) => x === input;
  const attrs = {};
  const button = { setAttribute: (k, v) => { attrs[k] = v; }, dataset: {} };
  let removed = null;
  const observe = (_, fn) => { removed = fn; return () => { removed = null; }; };
  const r = createReveal({ input, button, doc, win, setTimer: clock.setTimer, clearTimer: clock.clearTimer, observe });
  return { r, input, attrs, clock, doc, win, form, dialog, leave: () => { input.isConnected = false; removed?.(); } };
}

const submitEvent = (target) => { const e = new Event('submit', { bubbles: true }); Object.defineProperty(e, 'target', { value: target }); return e; };

test('KM-015 AC12 FR11 starts hidden; the button says its state; toggling keeps the value', () => {
  const { r, input, attrs } = setup();
  assert.equal(input.type, 'password');
  assert.equal(attrs['aria-pressed'], 'false');
  r.toggle();
  assert.equal(input.type, 'text');
  assert.equal(attrs['aria-pressed'], 'true');
  assert.equal(input.autocomplete, 'off', 'AC32: Chrome keeps no copy of a shown box in its session file');
  r.toggle();
  assert.equal(input.type, 'password');
  assert.equal(attrs['aria-pressed'], 'false');
  assert.equal(input.autocomplete, 'current-password');
  assert.equal(input.value, 'Mật khẩu ệ 123');
});

test('KM-015 AC13 FR12 still shown at 14 s, hidden at 15 s', () => {
  const { r, input, clock } = setup();
  r.toggle();
  clock.advance(14000);
  assert.equal(input.type, 'text');
  clock.advance(REVEAL_MS - 14000);
  assert.equal(input.type, 'password');
  assert.equal(REVEAL_MS, 15000);
});

test('KM-015 AC13 FR12 sending the form hides it before any handler of the form runs', () => {
  const { r, input, doc, form } = setup();
  r.toggle();
  let seen = null;
  form.addEventListener('submit', () => { seen = input.type; });
  // Capture on the document comes first, as in a browser.
  doc.dispatchEvent(submitEvent(form));
  form.dispatchEvent(submitEvent(form));
  assert.equal(input.type, 'password');
  assert.equal(seen, 'password');
  assert.equal(input.value, 'Mật khẩu ệ 123');
});

test('KM-015 AC13 FR12 the page hidden, the window losing focus, the box leaving, the dialog closing, or mask() each hide it', () => {
  const cases = {
    hidden: ({ doc }) => { doc.visibilityState = 'hidden'; doc.dispatchEvent(new Event('visibilitychange')); },
    blur: ({ win }) => win.dispatchEvent(new Event('blur')),
    leave: ({ leave }) => leave(),
    close: ({ dialog }) => dialog.dispatchEvent(new Event('close')),
    mask: ({ r }) => r.mask(),
  };
  for (const [name, act] of Object.entries(cases)) {
    const s = setup({ inDialog: name === 'close' });
    s.r.toggle();
    act(s);
    assert.equal(s.input.type, 'password', name);
    assert.equal(s.attrs['aria-pressed'], 'false', name);
    assert.equal(s.input.value, 'Mật khẩu ệ 123', name);
  }
});

test('KM-015 FR12 a visible page or another form sent elsewhere does not hide it; once hidden nothing is left listening', () => {
  const { r, input, doc, win, clock } = setup();
  r.toggle();
  doc.dispatchEvent(new Event('visibilitychange'));
  const other = new EventTarget();
  other.contains = () => false;
  doc.dispatchEvent(submitEvent(other));
  assert.equal(input.type, 'text');
  r.toggle();
  r.toggle();
  r.mask();
  input.type = 'text'; // as if shown some other way: no stale listener puts it back to dots
  win.dispatchEvent(new Event('blur'));
  clock.advance(REVEAL_MS);
  assert.equal(input.type, 'text');
});
