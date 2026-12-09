// KM-015 FR11 FR12 NFR08: the Hiện/Che button of every master password box, on the real app.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, grepDir, READ_DB } from '../../testkit/e2e/driver.mjs';

// A marker used as the master password, looked for everywhere afterwards (AC32).
const MARK = 'Mật khẩu ệ 123 MARK-REVEAL-5521';

let app;
let page;
before(async () => {
  app = await startApp();
  page = await app.newPage();
  await page.waitText('Tạo tài khoản');
});
after(async () => {
  const csp = await app.allCsp();
  await app.stop();
  assert.deepEqual(csp, [], 'AC31 no CSP violation in this file');
});

// Each master password box with its button: the name it is read with, its state, and what it shows.
const boxes = () => page.eval(`[...(document.querySelector('dialog[open]') ?? document).querySelectorAll('.pw-field')].map((w) => {
  const b = w.querySelector('button.reveal');
  return { label: w.querySelector('label').firstChild.textContent, type: w.querySelector('input').type, button: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed') };
})`);
const typeOf = (label) => page.eval(`[...document.querySelectorAll('.pw-field')].find((w) => w.querySelector('label').firstChild.textContent === ${JSON.stringify(label)})?.querySelector('input').type ?? null`);
const shownText = () => page.eval(`document.querySelector('.pw-field input[type=text]')?.value ?? null`);

test('KM-015 AC12 FR11 setup: each box has its own button, starts hidden, shows exactly what was typed; the meter does not change', async () => {
  assert.deepEqual(await boxes(), [
    { label: 'Master password', type: 'password', button: 'Hiện master password', pressed: 'false' },
    { label: 'Nhập lại master password', type: 'password', button: 'Hiện nhập lại master password', pressed: 'false' },
  ]);
  await page.fill('Master password', MARK);
  const meter = await page.eval(`document.querySelector('.strength')?.textContent`);
  await page.click('Hiện master password');
  assert.equal(await shownText(), MARK);
  assert.equal(await typeOf('Nhập lại master password'), 'password', 'the other box stays hidden');
  assert.equal(await page.eval(`document.querySelector('.pw-field button[aria-pressed=true]').getAttribute('aria-label')`), 'Hiện master password');
  assert.equal(await page.eval(`document.querySelector('.strength')?.textContent`), meter);
  // Keyboard: the button is reached with Tab and pressed with Space.
  await page.eval(`document.querySelector('.pw-field button.reveal').focus()`);
  await page.key(' ', { code: 'Space', text: ' ' });
  assert.equal(await typeOf('Master password'), 'password');
  assert.equal(await page.value('Master password'), MARK);
  await page.shot('reveal-setup');
});

test('KM-015 AC12 FR11 the login screen has the button too', async () => {
  await page.click('Đăng nhập');
  await page.waitFor(page.find('Username'));
  assert.deepEqual((await boxes()).map((b) => [b.label, b.type, b.button]), [['Master password', 'password', 'Hiện master password']]);
  await page.click('Quay lại');
  await page.waitText('Tạo tài khoản');
});

test('KM-015 AC13 FR12 still shown at 14 s, hidden at 15 s, typed text kept', async () => {
  await page.fill('Master password', MARK);
  await page.click('Hiện master password');
  const t0 = Date.now();
  await new Promise((r) => setTimeout(r, 14000 - (Date.now() - t0) - 200));
  assert.equal(await typeOf('Master password'), 'text', '14 s');
  await page.waitFor(`document.querySelector('.pw-field input').type === 'password'`, { timeout: 2000, what: 'hidden at 15 s' });
  assert.ok(Date.now() - t0 >= 14900, `${Date.now() - t0} ms`);
  assert.equal(await page.value('Master password'), MARK);
});

test('KM-015 AC13 FR12 the page hidden or the window losing focus hides it', async () => {
  await page.click('Hiện master password');
  await page.setBackground(true);
  await page.setBackground(false);
  assert.equal(await typeOf('Master password'), 'password', 'page hidden');
  await page.click('Hiện master password');
  await page.eval(`window.dispatchEvent(new Event('blur'))`);
  assert.equal(await typeOf('Master password'), 'password', 'window blur');
  assert.equal(await page.value('Master password'), MARK);
});

test('KM-015 AC13 FR12 sending the setup form hides it before the account is made', async () => {
  await page.fill('Nhập lại master password', MARK);
  await page.click('Hiện master password');
  await page.click('Hiện nhập lại master password');
  await page.eval(`window.__typesAtSubmit = null; document.addEventListener('submit', () => { window.__typesAtSubmit = [...document.querySelectorAll('.pw-field input')].map((i) => i.type); }, { once: true })`);
  await page.click('Tạo tài khoản');
  await page.waitFor(page.find('Khoá'), { what: 'main screen' });
  assert.deepEqual(await page.eval(`window.__typesAtSubmit`), ['password', 'password']);
});

test('KM-015 AC12 AC13 FR11 FR12 the register dialog: button there; closing the dialog hides it', async () => {
  await page.click('Cài đặt');
  await page.click('Đăng ký để đồng bộ');
  await page.waitFor(`document.querySelector('dialog[open] .pw-field')`);
  assert.deepEqual((await boxes()).map((b) => [b.label, b.type, b.button, b.pressed]), [['Master password hiện tại', 'password', 'Hiện master password hiện tại', 'false']]);
  await page.fill('Master password hiện tại', MARK);
  await page.click('Hiện master password hiện tại');
  const input = await page.eval(`(window.__pw = document.querySelector('dialog[open] .pw-field input')).type`);
  assert.equal(input, 'text');
  await page.click('Huỷ');
  await page.waitFor(`!document.querySelector('dialog[open]')`);
  assert.equal(await page.eval(`window.__pw.type`), 'password');
  await page.eval(`delete window.__pw`);
});

test('KM-015 AC13 FR12 unlock: a wrong password then the right one, each send hides it; locking hides it', async () => {
  await page.click('Khoá');
  await page.waitFor(page.find('Mở khoá'));
  assert.deepEqual((await boxes()).map((b) => [b.label, b.type, b.button]), [['Master password', 'password', 'Hiện master password']]);
  await page.fill('Master password', `${MARK}x`);
  await page.click('Hiện master password');
  await page.click('Mở khoá');
  await page.waitText('Sai mật khẩu');
  assert.equal(await typeOf('Master password'), 'password', 'after a wrong password');
  await page.fill('Master password', MARK);
  await page.click('Hiện master password');
  await page.eval(`window.__pw = document.querySelector('.pw-field input')`);
  await page.click('Mở khoá');
  await page.waitFor(page.find('Khoá'), { what: 'main screen' });
  assert.equal(await page.eval(`window.__pw.type`), 'password', 'after the right one');
  // A dialog with a shown box, then the app locks: the box is gone and was hidden on the way.
  await page.click('Cài đặt');
  await page.click('Đăng ký để đồng bộ');
  await page.fill('Master password hiện tại', MARK);
  await page.click('Hiện master password hiện tại');
  await page.eval(`window.__pw = document.querySelector('dialog[open] .pw-field input')`);
  // Ten idle minutes pass (Date.now jumps, as in lock.e2e.js): the app locks with the dialog still open.
  await page.eval(`(() => { const real = Date.now.bind(Date); Date.now = () => real() + 11 * 60000; })()`);
  await page.waitFor(page.find('Mở khoá'), { timeout: 5000 });
  await page.frame();
  assert.equal(await page.eval(`window.__pw.type`), 'password', 'after the lock');
  await page.eval(`delete window.__pw`);
});

test('KM-015 AC32 NFR08 the marker shown and typed is nowhere in console, errors, URLs or stored data', async () => {
  await page.fill('Master password', MARK);
  await page.click('Hiện master password');
  await page.click('Mở khoá');
  await page.waitFor(page.find('Khoá'), { what: 'main screen' });
  await page.click('Khoá');
  await page.waitFor(page.find('Mở khoá'));
  const logs = JSON.stringify([page.console, page.errors, page.requests, await page.eval(`location.href`)]);
  assert.ok(!logs.includes('MARK-REVEAL'), 'console, errors, URLs');
  const stored = JSON.stringify([await page.eval(READ_DB), await page.eval(`JSON.stringify({ ...localStorage })`), await page.eval(`JSON.stringify({ ...sessionStorage })`)]);
  assert.ok(!stored.includes('MARK-REVEAL'), 'IndexedDB, localStorage, sessionStorage');
  await app.restartChrome();
  const hits = await grepDir(app.profile, ['MARK-REVEAL-5521']);
  assert.deepEqual(hits, [], 'the Chrome profile on disk');
});
