// Settings of this device. Shows only the auto-lock rule that applies to this kind of device (F-AUTH-11).
// KM-015: theme and mode, kept on this device only; changing them writes nothing to the vault.
import { h, openDialog } from './dom.js';
import { BACKGROUND_CHOICES, IDLE_CHOICES } from '../settings.js';
import { MODE_CHOICES, listThemes, readAppearance, setAppearance } from '../appearance.js';
import { openLogout, openRegister } from './account-dialogs.js';

// One radio per registered theme, each with its preview; the one in use says so in words (FR04).
function themeChoices() {
  const current = readAppearance().theme;
  const box = h('fieldset', { class: 'theme-choices' }, h('legend', { class: 'visually-hidden' }, 'Chủ đề'));
  const draw = (selected) => {
    box.replaceChildren(box.firstChild, ...listThemes().map((t) => {
      const on = t.id === selected;
      return h('label', { class: on ? 'theme-choice on' : 'theme-choice' },
        h('input', { type: 'radio', name: 'theme', value: t.id, checked: on, on: { change: () => { setAppearance({ theme: t.id }); draw(t.id); box.querySelector(`input[value="${CSS.escape(t.id)}"]`)?.focus(); } } }),
        h('span', { class: 'theme-preview', 'data-for': t.id, 'aria-hidden': 'true' }),
        h('span', { class: 'theme-name' }, t.name),
        on ? h('span', { class: 'theme-on' }, '✓ Đang dùng') : null);
    }));
  };
  draw(current);
  return box;
}

// System (default), Dark, Light (FR05).
function modeChoices() {
  const current = readAppearance().mode;
  return h('fieldset', { class: 'seg mode-choices' }, h('legend', { class: 'visually-hidden' }, 'Giao diện'),
    MODE_CHOICES.map((m) => h('label', { class: 'mode-choice' },
      h('input', { type: 'radio', name: 'mode', value: m.id, checked: m.id === current, on: { change: () => setAppearance({ mode: m.id }) } }),
      h('span', null, m.label))));
}

export function openSettings(app) {
  const d = openDialog(app, { title: 'Cài đặt' });
  const { touch, state } = app;
  const key = touch ? 'backgroundMs' : 'idleMs';
  const choices = touch ? BACKGROUND_CHOICES : IDLE_CHOICES;
  const label = touch ? 'Khoá sau khi chuyển nền' : 'Tự khoá khi không thao tác';
  const select = h('select', {
    'aria-label': label,
    on: { change: (e) => app.changeSettings({ [key]: Number(e.target.value) }, 'Đã lưu.') },
  }, choices.map((c) => h('option', { value: String(c.ms), selected: c.ms === state.settings[key] }, c.label)));
  // KM-006 FR03, FR10: registering is offered to a local account, logging out only to a registered one.
  const account = state.account;
  const accountRow = account?.registered
    ? h('div', { class: 'row-flex' }, h('span', { class: 'grow' }, `Tài khoản: ${account.username}`),
      h('button', { on: { click: () => { d.close(); openLogout(app); } } }, 'Đăng xuất'))
    : h('div', { class: 'row-flex' }, h('span', { class: 'grow hint' }, 'Dữ liệu chỉ ở trên máy này.'),
      h('button', { on: { click: () => { d.close(); openRegister(app); } } }, 'Đăng ký để đồng bộ'));
  d.setBody(
    h('label', { class: 'f' }, label, select),
    h('p', { class: 'hint' }, 'Chỉ áp dụng trên thiết bị này.'),
    h('h3', null, 'Chủ đề'),
    themeChoices(),
    h('h3', null, 'Giao diện'),
    modeChoices(),
    h('p', { class: 'hint' }, 'Chủ đề và giao diện chỉ áp dụng trên thiết bị này.'),
    h('h3', null, 'Tài khoản'),
    accountRow);
  d.setFoot(h('button', { class: 'primary', on: { click: d.close } }, 'Đóng'));
}
