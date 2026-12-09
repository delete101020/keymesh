// Entry point: draws the screens and redraws the regions the app names. The only place that binds
// app state to DOM regions.
import { createApp } from '../app.js';
import { h, confirmDialog, focusKey, replaceRegion } from './dom.js';
import { icon } from './icons.js';
import { renderSetup, renderUnlock, renderError } from './gate.js';
import { renderNav } from './nav.js';
import { renderList } from './list.js';
import { renderDetail, stopOtpTicks } from './detail.js';
import { renderEdit } from './edit.js';
import { openSettings } from './settings-dialog.js';
import { bindNavHistory, narrowQuery } from './nav-history.js';
import { registerPwa } from '../pwa.js';
import { renderStatusBar, renderStatusDot, renderSyncBanner } from './sync-status.js';

const root = document.getElementById('root');
const toastEl = document.getElementById('toast');
const updateEl = document.getElementById('update');

const app = createApp({
  confirmDiscard: () => confirmDialog(app, { title: 'Bỏ bản nháp?', message: 'Những gì vừa sửa chưa được lưu sẽ mất.', confirmLabel: 'Bỏ bản nháp' }),
});

let main = null;

function buildMain() {
  // KM-006 FR31: the sync status, as a dot in the header (narrow) and a bar at the bottom (wide).
  const dot = h('span', { class: 'syncdot-slot' });
  const bar = h('footer', { class: 'syncbar-slot', 'aria-label': 'Đồng bộ' });
  // KM-015 FR13 FR14: always in the page, so what appears in it is announced; empty unless sync needs the user.
  const banner = h('div', { class: 'syncbanner-slot', role: 'status' });
  const search = h('input', {
    type: 'search',
    'aria-label': 'Tìm kiếm',
    placeholder: 'Tìm item, field, ghi chú…',
    autocomplete: 'off',
    fk: 'search',
    // KM-015 FR16: typed on the phone home screen, the search covers the whole vault.
    on: { input: (e) => app.setQuery(e.target.value, { everywhere: narrowQuery().matches && app.state.pane === 'nav' }) },
  });
  const header = h('header', { class: 'top' },
    h('button', { class: 'icon m-back', 'aria-label': 'Quay lại', fk: 'back', on: { click: () => app.back() } }, icon('back')),
    h('div', { class: 'brand' }, h('span', { class: 'mark' }, icon('key')), h('span', null, 'KeyMesh')),
    h('div', { class: 'search' }, search, icon('search'), h('kbd', { 'aria-hidden': 'true' }, navigator.platform.startsWith('Mac') ? '⌘K' : 'Ctrl K')),
    h('span', { class: 'spacer' }),
    dot,
    h('button', { 'aria-label': 'Cài đặt', fk: 'settings', on: { click: () => openSettings(app) } }, icon('gear')),
    h('button', { 'aria-label': 'Khoá', fk: 'lock', on: { click: () => app.lock() } }, icon('lock')));
  const side = h('nav', { class: 'side', 'aria-label': 'Điều hướng' });
  const list = h('section', { class: 'list', 'aria-label': 'Danh sách item' });
  const detail = h('section', { class: 'detail', 'aria-label': 'Chi tiết item' });
  const cols = h('main', { class: 'cols' }, side, list, detail);
  const shell = h('div', { class: 'app' }, header, banner, cols, bar);
  return { shell, cols, search, side, list, detail, dot, bar, banner };
}

function setPane() {
  main.cols.dataset.pane = app.state.pane;
  main.shell.dataset.pane = app.state.pane;
}

function renderScreen() {
  const { screen, errorDetail } = app.state;
  stopOtpTicks();
  main = null;
  if (screen === 'main') {
    main = buildMain();
    root.replaceChildren(main.shell);
    setPane();
    drawRegions(['nav', 'list', 'detail', 'sync']);
    focusKey('nav-all');
    return;
  }
  if (screen === 'setup') root.replaceChildren(renderSetup(app));
  else if (screen === 'locked') root.replaceChildren(renderUnlock(app));
  else if (screen === 'error') root.replaceChildren(renderError(errorDetail));
  else root.replaceChildren();
  focusKey(screen === 'setup' ? 'setup-pw' : 'unlock-pw');
}

function drawRegions(regions) {
  if (!main) return;
  if (regions.includes('pane')) setPane();
  if (regions.includes('search')) main.search.value = app.state.query;
  if (regions.includes('sync')) {
    replaceRegion(main.dot, renderStatusDot(app));
    replaceRegion(main.bar, renderStatusBar(app));
    replaceRegion(main.banner, renderSyncBanner(app));
    main.banner.hidden = !main.banner.firstChild;
  }
  if (regions.includes('nav')) replaceRegion(main.side, renderNav(app));
  if (regions.includes('list')) replaceRegion(main.list, renderList(app));
  if (regions.includes('detail')) {
    stopOtpTicks();
    replaceRegion(main.detail, app.state.mode === 'view' ? renderDetail(app) : renderEdit(app));
  }
  if (app.state.focus) {
    const key = app.state.focus;
    app.state.focus = null;
    queueMicrotask(() => focusKey(key));
  }
}

function showToast(toast) {
  toastEl.replaceChildren();
  toastEl.className = '';
  toastEl.hidden = !toast;
  if (toast) {
    toastEl.className = toast.kind;
    toastEl.textContent = toast.message;
  }
}

const pwa = registerPwa({ onUpdateReady: () => app.updateReady() });

function showUpdate() {
  updateEl.hidden = !app.state.updateReady;
  updateEl.replaceChildren(
    h('span', { class: 'grow' }, 'Có phiên bản mới của KeyMesh.'),
    h('button', { class: 'primary', on: { click: async () => {
      if (await app.leaveForUpdate()) pwa.apply();
    } } }, 'Tải lại'));
}

app.on((regions, payload) => {
  if (regions.includes('toast') && payload !== undefined) return showToast(payload);
  if (regions.includes('update')) return showUpdate();
  // An attribute, so CSS can hide everything including dialogs, which sit above any z-index.
  if (regions.includes('shield')) return document.body.toggleAttribute('data-shield', app.state.shielded);
  if (regions.includes('screen')) return renderScreen();
  return drawRegions(regions);
});

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && main) {
    e.preventDefault();
    if (!document.querySelector('dialog[open]')) main.search.focus();
  }
});

// The detail view lays out its buttons by width. A form keeps what is being typed, so it is left alone.
narrowQuery().addEventListener('change', () => {
  if (app.state.mode === 'view') drawRegions(['detail']);
});

// "Đã đồng bộ · 2 phút trước" moves on by itself.
setInterval(() => drawRegions(['sync']), 30_000);

bindNavHistory(app);
app.bindActivity();
app.boot();
pwa.start();
