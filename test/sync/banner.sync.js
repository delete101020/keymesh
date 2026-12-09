// KM-015 FR13 FR14 FR19 FR06: the sync strip on the main screen, the status colours in both modes, and the mode
// staying on one device. Real browsers against a real local server; states made as in status.sync.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PASSWORD, REGISTRATION_TOKEN, READ_DB_ALL, createItem, login, newUsername, register, setup, startDevices, unlock, waitClean } from '../../testkit/sync-devices.mjs';

let env;
test.before(async () => {
  env = await startDevices({ names: [] });
});
test.after(() => env?.stop());

let n = 0;
let opened = [];
const fresh = async () => {
  const d = await env.add(`b${++n}`);
  opened.push(d);
  return d.page;
};
// Each test closes its browsers, so the file does not end up with a dozen Chrome profiles at once. CSP is
// checked here, since env.stop() no longer sees them.
test.afterEach(async () => {
  for (const d of opened) {
    assert.deepEqual(await d.app.allCsp(), [], `CSP on ${d.name}`);
    await d.app.stop();
    env.devices.splice(env.devices.indexOf(d), 1);
  }
  opened = [];
});
const waitBar = (page, text, timeout = 15000) => page.waitFor(`document.querySelector('.syncbar [role=status]')?.textContent.startsWith(${JSON.stringify(text)})`, { what: `status "${text}"`, timeout });
const nudge = async (page) => {
  await page.setBackground(true);
  await page.setBackground(false);
};
// What the strip shows, or null when there is none.
const strip = (page) => page.eval(`(() => {
  const all = document.querySelectorAll('.sync-banner');
  if (all.length === 0) return null;
  const b = all[0];
  const slot = b.closest('[role=status]');
  return { count: all.length, symbol: b.querySelector('.sync-sym').textContent, title: b.querySelector('b').textContent, why: b.querySelector('.sync-why').textContent,
    buttons: [...b.querySelectorAll('button')].map((x) => x.textContent), inStatus: !!slot && slot.textContent.includes(b.querySelector('b').textContent), tone: [...b.classList].find((c) => c.startsWith('tone-')) };
})()`);
const noStrip = async (page, what) => assert.equal(await strip(page), null, `no strip: ${what}`);

async function registered() {
  const page = await fresh();
  await setup(page);
  await createItem(page, { title: 'Banner item', values: { Password: 'pw-banner' } });
  const username = newUsername('bn');
  assert.equal(await register(page, { username, token: REGISTRATION_TOKEN, password: PASSWORD }), '');
  await waitClean(page);
  return { page, username };
}

// The colour a token resolves to, in the form getComputedStyle gives colours.
const tokenColor = (page, name) => page.eval(`(() => { const s = document.createElement('span'); s.style.color = 'var(${name})'; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; })()`);
const symColor = (page, sel) => page.eval(`getComputedStyle(document.querySelector(${JSON.stringify(sel)})).color`);
const TONE_TOKEN = { 'tone-red': '--danger', 'tone-gray': '--muted', 'tone-blue': '--info', 'tone-yellow': '--warn', 'tone-green': '--ok' };
// FR19: in both modes, the symbol of the bar (and of the strip) takes the colour of its tone.
async function tonesInBothModes(page, seen, label) {
  for (const scheme of ['dark', 'light']) {
    await page.colorScheme(scheme);
    const tone = await page.eval(`[...document.querySelector('.syncbar').classList].find((c) => c.startsWith('tone-'))`);
    const want = await tokenColor(page, TONE_TOKEN[tone]);
    assert.equal(await symColor(page, '.syncbar .sync-sym'), want, `${label} ${scheme} bar`);
    if (await page.eval(`!!document.querySelector('.sync-banner')`)) assert.equal(await symColor(page, '.sync-banner .sync-sym'), want, `${label} ${scheme} strip`);
    seen[`${label}-${scheme}`] = tone;
    await page.shot(`banner-${label}-${scheme}`);
  }
  await page.colorScheme('dark');
}

test('KM-015 AC15 AC22 FR13 no strip while local, synced, pending or syncing; the syncing symbol is the one thing that turns, and stops with reduced motion', async () => {
  const local = await fresh();
  await setup(local);
  await waitBar(local, 'Chỉ trên máy này');
  await noStrip(local, 'local');

  const { page } = await registered();
  await waitBar(page, 'Đã đồng bộ');
  await noStrip(page, 'synced');
  await createItem(page, { title: 'Pending item' });
  await page.waitFor(`/thay đổi chờ/.test(document.querySelector('.syncbar [role=status]').textContent)`, { timeout: 3000 });
  await noStrip(page, 'pending');
  await waitClean(page);

  let release;
  const held = new Promise((r) => (release = r));
  const offHold = await page.intercept('*/api/vaults', async () => (await held, 'continue'));
  await nudge(page);
  await waitBar(page, 'Đang đồng bộ');
  await noStrip(page, 'syncing');
  await page.reducedMotion(false); // the devices of sync tests start with reduced motion (testkit/sync-devices.mjs)
  const moving = await page.runningAnimations();
  const outside = moving.running.filter((a) => !a.inScene && !(a.name === 'sync-spin' && a.target.includes('sync-sym')));
  assert.deepEqual(outside, [], 'only the scene and the syncing symbol move');
  assert.ok(moving.running.some((a) => a.name === 'sync-spin'), 'the syncing symbol turns');
  await page.reducedMotion(true);
  const still = await page.runningAnimations();
  assert.deepEqual([still.running, still.styled], [[], []], 'reduced motion: nothing moves, syncing included');
  await page.reducedMotion(false);
  release();
  await offHold();
  await waitBar(page, 'Đã đồng bộ');
  await noStrip(page, 'synced again');
});

test('KM-015 AC14 AC16 AC23 FR13 FR14 FR19 offline: the strip, in view everywhere, read out without taking focus; Đồng bộ ngay says no network', async () => {
  const { page } = await registered();
  const seen = {};
  await page.setOffline(true);
  await nudge(page);
  await waitBar(page, 'Offline', 20000);
  const s = await strip(page);
  assert.deepEqual({ ...s, why: undefined }, { count: 1, symbol: '○', title: 'Offline', why: undefined, buttons: ['Đồng bộ ngay'], inStatus: true, tone: 'tone-gray' });
  assert.match(s.why, /^Không có kết nối tới server\. Lần thành công gần nhất: vừa xong\.$/);
  await tonesInBothModes(page, seen, 'offline');

  // AC16, desktop: every filter and an item open; the strip in view, focus where it was.
  await page.viewport(1280, 800);
  const filters = await page.eval(`[...document.querySelectorAll('.side .nav-item')].map((b) => b.getAttribute('aria-label'))`);
  for (const f of [...filters, 'item']) {
    if (f === 'item') {
      await page.click(filters[0]);
      await page.click('Banner item', { exact: false, selector: '.list .row' });
    }
    else await page.click(f);
    const focused = await page.eval(`document.activeElement?.dataset?.fk ?? document.activeElement?.tagName`);
    const inView = await page.eval(`(() => { const r = document.querySelector('.sync-banner').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height > 0; })()`);
    assert.ok(inView, `in view: ${f}`);
    assert.equal(await page.eval(`document.activeElement?.dataset?.fk ?? document.activeElement?.tagName`), focused, `focus kept: ${f}`);
  }

  // Offline with a change waiting: the same strip, with the count.
  await createItem(page, { title: 'Offline item' });
  await waitBar(page, 'Offline – 1 thay đổi chờ', 20000);
  assert.equal((await strip(page)).title, 'Offline – 1 thay đổi chờ');

  // Đồng bộ ngay while offline: says so at once, asks nothing of the server.
  const calls = page.apiCalls().length;
  await page.click('Đồng bộ ngay', { selector: '.sync-banner button' });
  await page.waitText('Không có mạng');
  assert.equal(page.apiCalls().length, calls);

  // AC16, phone 360×640: home and list; at most 3 taps from the home screen to a copy.
  await page.phone(360, 640);
  await page.click('Quay lại').catch(() => {});
  await page.click('Quay lại').catch(() => {});
  await page.waitFor(`document.querySelector('.cols').dataset.pane === 'nav'`);
  for (const where of ['home', 'list']) {
    if (where === 'list') await page.click('Tất cả, 2 item');
    const inView = await page.eval(`(() => { const r = document.querySelector('.sync-banner').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height > 0; })()`);
    assert.ok(inView, `phone ${where}`);
    await page.shot(`banner-offline-360-${where}`);
  }
  await page.click('Quay lại');
  await page.waitFor(`document.querySelector('.cols').dataset.pane === 'nav'`);
  await env.devices.at(-1).app.grantClipboard();
  await page.click('Banner item', { exact: false, selector: '.home-row' }); // tap 1
  await page.click('Copy Password'); // tap 2
  await page.waitText('Đã copy');
  await page.viewport(1280, 800);
  await page.setOffline(false);
  await waitClean(page);
  await page.waitFor(`!document.querySelector('.sync-banner')`, { what: 'strip gone once online', timeout: 20000 });
  console.log('KM-015 AC23 tones:', JSON.stringify(seen));
});

test('KM-015 AC14 AC15 AC23 FR13 FR14 error: cause and Đồng bộ ngay (one round within 1 s); error and offline together give one strip; it goes by itself', async () => {
  const { page } = await registered();
  const seen = {};
  let failing = true;
  const off = await page.intercept('*/api/vaults', () => (failing ? { status: 503, body: { error: 'internal', message: 'x' } } : 'continue'));
  await nudge(page);
  await waitBar(page, 'Lỗi đồng bộ');
  assert.deepEqual(await strip(page), { count: 1, symbol: '⚠', title: 'Lỗi đồng bộ', why: 'Server đang gặp lỗi. Sẽ tự thử lại.', buttons: ['Đồng bộ ngay'], inStatus: true, tone: 'tone-red' });
  await tonesInBothModes(page, seen, 'error');

  // With the network gone too: still one strip, and it is the one sync.js puts first.
  await page.setOffline(true);
  await new Promise((r) => setTimeout(r, 500));
  const both = await strip(page);
  const barText = await page.eval(`document.querySelector('.syncbar [role=status]').textContent`);
  assert.equal(both.count, 1);
  assert.equal(both.title, barText, 'the strip follows the bar');
  seen.errorAndOffline = both.title;
  // Back online with the server still failing: the error strip again, then the server recovers.
  await page.setOffline(false);
  await nudge(page);
  await waitBar(page, 'Lỗi đồng bộ', 20000);

  // Đồng bộ ngay: the server is back just as it is pressed, before the app's own retry. The round starts at once
  // and ends synced; the strip goes without anything else. Pressed in the page, as the strip may move the layout.
  const before = page.apiCalls().filter((p) => p === '/api/vaults').length;
  failing = false;
  const t0 = Date.now();
  await page.eval(`document.querySelector('.sync-banner button').click()`);
  await waitBar(page, 'Đã đồng bộ', 5000);
  const ms = Date.now() - t0;
  assert.equal(page.apiCalls().filter((p) => p === '/api/vaults').length - before, 1, 'one round');
  assert.ok(ms <= 1000, `${ms} ms`);
  await page.waitFor(`!document.querySelector('.sync-banner')`, { what: 'strip gone' });
  await off();

  // An error that clears on its own: the strip goes with it.
  const off500 = await page.intercept('*/api/vaults/*', (req) => (req.method === 'PUT' ? { status: 500, body: { error: 'internal', message: 'x' } } : 'continue'));
  await createItem(page, { title: 'Error item' });
  await waitBar(page, 'Lỗi đồng bộ', 20000);
  assert.equal((await strip(page)).title, 'Lỗi đồng bộ');
  await off500();
  await nudge(page);
  await waitBar(page, 'Đã đồng bộ', 20000);
  await page.waitFor(`!document.querySelector('.sync-banner')`, { what: 'strip gone by itself' });
  console.log('KM-015 AC15 AC23:', JSON.stringify({ ...seen, roundMs: ms }));
});

test('KM-015 AC14 AC15 AC23 FR13 needs login: the strip opens the log-in-again dialog; logged out has none', async () => {
  const { page, username } = await registered();
  const seen = {};
  env.server.exec('DELETE FROM dt_session');
  await nudge(page);
  await waitBar(page, 'Cần đăng nhập lại');
  assert.deepEqual(await strip(page), { count: 1, symbol: '⚠', title: 'Cần đăng nhập lại', why: 'Phiên đăng nhập đã hết. Dữ liệu và thay đổi vẫn giữ trên máy.', buttons: ['Đăng nhập lại'], inStatus: true, tone: 'tone-red' });
  await tonesInBothModes(page, seen, 'needs-login');
  // Keyboard: the strip's button is reached with Tab and has a visible focus ring (AC27).
  await page.tabTo('Đăng nhập lại');
  assert.notEqual(await page.eval(`getComputedStyle(document.activeElement).outlineStyle`), 'none');
  await page.key('Enter', { text: '\r' });
  await page.waitFor(`document.querySelector('dialog[open]')`);
  assert.equal(await page.value('Username'), username);
  await page.fill('Master password', PASSWORD);
  await page.click('Đăng nhập', { selector: 'button[type=submit]' });
  await page.waitFor(`!document.querySelector('dialog[open]')`, { timeout: 30000 });
  await waitBar(page, 'Đã đồng bộ', 20000);
  await noStrip(page, 'logged in again');

  const other = await fresh();
  assert.equal(await login(other, { username, password: PASSWORD }), 'main');
  await other.click('Cài đặt');
  await other.click('Đăng xuất');
  await other.click('Đăng xuất, giữ dữ liệu');
  await unlock(other);
  await waitBar(other, 'Đã đăng xuất');
  await noStrip(other, 'logged out');
  console.log('KM-015 AC23 tones:', JSON.stringify(seen));
});

test('KM-015 AC07 FR06 NFR08 changing the mode on one device: the other does not change; no request, no change waiting, no vault write', async () => {
  const { page: a, username } = await registered();
  const b = await fresh();
  assert.equal(await login(b, { username, password: PASSWORD }), 'main');
  await waitBar(b, 'Đã đồng bộ', 20000);
  await a.colorScheme('dark');
  await b.colorScheme('dark');
  const rowsBefore = JSON.stringify((await a.eval(READ_DB_ALL)).rows);
  const callsBefore = a.apiCalls().length;
  await a.click('Cài đặt');
  await a.eval(`[...document.querySelectorAll('dialog[open] .mode-choice')].find((l) => l.textContent === 'Sáng').click()`);
  await a.click('Đóng');
  assert.equal(await a.eval(`document.documentElement.dataset.mode`), 'light');
  await new Promise((r) => setTimeout(r, 2500)); // longer than the 1.5 s before a push
  assert.equal(a.apiCalls().length, callsBefore, 'no request');
  assert.equal(JSON.stringify((await a.eval(READ_DB_ALL)).rows), rowsBefore, 'the vault rows are untouched');
  assert.match(await a.eval(`document.querySelector('.syncbar [role=status]').textContent`), /^Đã đồng bộ/, 'nothing waiting');
  await nudge(b);
  await waitBar(b, 'Đã đồng bộ', 20000);
  assert.equal(await b.eval(`document.documentElement.dataset.mode`), 'dark');
  assert.equal(await b.eval(`localStorage.getItem('keymesh.appearance')`), null);
});
