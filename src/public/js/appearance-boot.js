// KM-015: puts the theme and mode chosen on this device on <html> before the body is drawn (FR07).
// The one classic script of the app (docs/02): a module runs after parsing, too late for the first frame.
// It sits after the stylesheets in <head>, so the theme tokens are already there when it reads them.
// The choice lives in localStorage, never in the vault: it holds a theme id and a mode, nothing else (NFR08).
(function () {
  'use strict';
  var KEY = 'keymesh.appearance';
  var DEFAULT_THEME = 'galaxy';
  var MODES = ['system', 'dark', 'light'];
  var hasDom = typeof document !== 'undefined';

  // Only a known theme id and mode survive; anything else falls back without an error (FR08).
  function clean(raw, known) {
    var out = { theme: DEFAULT_THEME, mode: 'system' };
    if (!raw || typeof raw !== 'object') return out;
    if (typeof raw.theme === 'string' && (!known || known.indexOf(raw.theme) >= 0)) out.theme = raw.theme;
    if (MODES.indexOf(raw.mode) >= 0) out.mode = raw.mode;
    return out;
  }

  function resolveMode(mode, systemDark) {
    return mode === 'dark' || mode === 'light' ? mode : (systemDark ? 'dark' : 'light');
  }

  // A theme is registered by its <link data-theme-id> in index.html; the list is read from there (FR09).
  function themes(doc) {
    var links = (doc || document).querySelectorAll('link[data-theme-id]');
    var out = [];
    for (var i = 0; i < links.length; i++) out.push({ id: links[i].getAttribute('data-theme-id'), name: links[i].getAttribute('data-theme-name') || links[i].getAttribute('data-theme-id') });
    return out;
  }

  function ids() {
    return themes().map(function (t) { return t.id; });
  }

  function read() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    return clean(raw, ids());
  }

  var media = hasDom && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function apply(pref) {
    var p = clean(pref, ids());
    var root = document.documentElement;
    root.setAttribute('data-theme', p.theme);
    root.setAttribute('data-mode', resolveMode(p.mode, !!(media && media.matches)));
    // The browser bar and the OS status bar follow the mode in use, not the system's (FR21).
    var meta = document.querySelector('meta[name="theme-color"]');
    var chrome = getComputedStyle(root).getPropertyValue('--chrome').trim();
    if (meta && chrome) meta.setAttribute('content', chrome);
    return p;
  }

  function write(pref) {
    var p = clean(pref, ids());
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* private mode: applies for this visit only */ }
    current = apply(p);
    return current;
  }

  var current = null;
  if (hasDom) {
    current = apply(read());
    var follow = function () { if (current.mode === 'system') apply(current); };
    if (media && media.addEventListener) media.addEventListener('change', follow);
    // Another tab changed it: follow, so two tabs of the app never disagree.
    window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) current = apply(read()); });
  }

  globalThis.keymeshAppearance = {
    KEY: KEY,
    MODES: MODES.slice(),
    DEFAULT_THEME: DEFAULT_THEME,
    clean: clean,
    resolveMode: resolveMode,
    themes: themes,
    read: read,
    write: write,
    current: function () { return current; },
  };
})();
