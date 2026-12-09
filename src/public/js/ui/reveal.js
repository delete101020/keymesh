// KM-015 FR11 FR12: a Hiện/Che button for a master password box. Shown text goes back to dots on the first of:
// 15 s, the form being sent (before any handler, so no browser keeps the plain text), the page hidden, the
// window losing focus, the box leaving the page or its dialog closing. What was typed stays as it is.
// A screenshot of the task switcher can still hold it for up to 15 s (docs/04).
import { h, field } from './dom.js';
import { icon } from './icons.js';

export const REVEAL_MS = 15000;

// The logic, without building anything: testable with fake input, button, document and window.
export function createReveal({ input, button, doc = globalThis.document, win = globalThis.window, setTimer = setTimeout, clearTimer = clearTimeout, observe = defaultObserve }) {
  let timer = null;
  let stopWatching = null;
  // Chrome writes the value of a text box to its session file on disk, but not of a password box or one marked
  // autocomplete=off (AC32). So while shown the box says off, and gets its own value back when hidden.
  let autocomplete = null;
  const shown = () => input.type === 'text';
  const listeners = [];
  const listen = (target, type, fn, capture = false) => {
    target?.addEventListener(type, fn, capture);
    listeners.push(() => target?.removeEventListener(type, fn, capture));
  };
  const draw = () => {
    button.setAttribute('aria-pressed', shown() ? 'true' : 'false');
    button.dataset.shown = shown() ? '1' : '';
  };
  const mask = () => {
    if (timer !== null) clearTimer(timer);
    timer = null;
    while (listeners.length) listeners.pop()();
    stopWatching?.();
    stopWatching = null;
    if (shown()) input.type = 'password';
    if (autocomplete !== null) input.autocomplete = autocomplete;
    autocomplete = null;
    draw();
  };
  const show = () => {
    autocomplete = input.autocomplete;
    input.autocomplete = 'off';
    input.type = 'text';
    draw();
    timer = setTimer(mask, REVEAL_MS);
    listen(doc, 'submit', (e) => { if (!e.target || e.target === input.form || e.target.contains?.(input)) mask(); }, true);
    listen(doc, 'visibilitychange', () => { if (doc.visibilityState === 'hidden') mask(); });
    listen(win, 'blur', mask);
    listen(input.closest?.('dialog'), 'close', mask);
    stopWatching = observe(doc, () => { if (!input.isConnected) mask(); });
  };
  const toggle = () => (shown() ? mask() : show());
  draw();
  return { toggle, mask, show, shown };
}

function defaultObserve(doc, fn) {
  if (typeof MutationObserver === 'undefined' || !doc?.body) return () => {};
  const mo = new MutationObserver(fn);
  mo.observe(doc.body, { childList: true, subtree: true });
  return () => mo.disconnect();
}

// The labelled box, with its button beside the box rather than inside the <label>, so the box's name stays
// the label alone. The button keeps one name and says its state with aria-pressed.
export function passwordField(label, input) {
  const name = `Hiện ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
  const button = h('button', { class: 'icon reveal', 'aria-label': name, 'aria-pressed': 'false' }, icon('eye'), icon('eyeOff'));
  const r = createReveal({ input, button });
  button.addEventListener('click', () => r.toggle());
  return { el: h('div', { class: 'pw-field' }, field(label, input), button), mask: r.mask };
}
