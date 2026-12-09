// KM-015: theme and mode on the real app. Cài đặt › Chủ đề / Giao diện, what survives, the first frame, the
// font, motion and the browser bar colour.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, setup, unlock, swControls } from '../../testkit/e2e/driver.mjs';

let app;
let page;
before(async () => {
  app = await startApp();
  page = await app.newPage();
  await page.waitText('Tạo tài khoản');
  await setup(page);
});
after(async () => {
  const csp = await app.allCsp();
  const off = [...app.pages.values()].flatMap((p) => p.offOrigin());
  await app.stop();
  assert.deepEqual(csp, [], 'AC31 no CSP violation in this file');
  assert.deepEqual(off, [], 'AC31 no request left the origin');
});

const mode = () => page.eval(`document.documentElement.dataset.mode`);
const theme = () => page.eval(`document.documentElement.dataset.theme`);
const bg = () => page.eval(`getComputedStyle(document.body).backgroundColor`);
const stored = () => page.eval(`localStorage.getItem('keymesh.appearance')`);
const DARK_BG = 'rgb(3, 3, 8)';
const LIGHT_BG = 'rgb(248, 246, 251)';

async function openSettings() {
  await page.click('Cài đặt');
  await page.waitFor(`document.querySelector('dialog[open]')`);
}
async function closeSettings() {
  await page.click('Đóng');
  await page.waitFor(`!document.querySelector('dialog[open]')`);
}
// Picks a mode the way a user does: a click on its label.
async function pickMode(label) {
  await openSettings();
  await page.eval(`[...document.querySelectorAll('dialog[open] .mode-choice')].find((l) => l.textContent === ${JSON.stringify(label)}).click()`);
  await closeSettings();
}

test('KM-015 AC04 FR04 Cài đặt › Chủ đề: Ngân hà with a preview, marked in use in words and for a screen reader', async () => {
  await openSettings();
  const choices = await page.eval(`[...document.querySelectorAll('dialog[open] .theme-choice')].map((l) => ({
    name: l.querySelector('.theme-name').textContent,
    checked: l.querySelector('input[type=radio]').checked,
    preview: getComputedStyle(l.querySelector('.theme-preview')).backgroundImage !== 'none',
    inUse: l.querySelector('.theme-on')?.textContent ?? null,
  }))`);
  assert.deepEqual(choices, [{ name: 'Ngân hà', checked: true, preview: true, inUse: '✓ Đang dùng' }]);
  // A radio group: the reader announces "Ngân hà, radio, checked"; the group is named.
  assert.equal(await page.eval(`document.querySelector('dialog[open] .theme-choices legend').textContent`), 'Chủ đề');
  await page.shot('settings-theme');
  await closeSettings();
});

test('KM-015 AC05 FR05 System by default and follows the OS; Dark and Light ignore it; no reload', async () => {
  await page.eval(`window.__noReload = true`);
  await openSettings();
  assert.deepEqual(await page.eval(`[...document.querySelectorAll('dialog[open] .mode-choice')].map((l) => [l.textContent, l.querySelector('input').checked])`), [['Hệ thống', true], ['Tối', false], ['Sáng', false]]);
  await closeSettings();
  await page.colorScheme('light');
  assert.equal(await mode(), 'light');
  await page.colorScheme('dark');
  assert.equal(await mode(), 'dark');
  await pickMode('Tối');
  await page.colorScheme('light');
  assert.equal(await mode(), 'dark');
  assert.equal(await bg(), DARK_BG);
  await page.colorScheme('dark');
  await pickMode('Sáng');
  assert.equal(await mode(), 'light');
  assert.equal(await bg(), LIGHT_BG);
  assert.equal(await page.eval(`window.__noReload`), true);
  assert.equal(await theme(), 'galaxy');
});

test('KM-015 AC25 FR21 the browser bar follows the mode in use, not the OS', async () => {
  await page.colorScheme('dark');
  await pickMode('Sáng');
  assert.equal(await page.eval(`document.querySelector('meta[name=theme-color]').content`), '#f8f6fb');
  await pickMode('Tối');
  assert.equal(await page.eval(`document.querySelector('meta[name=theme-color]').content`), '#030308');
  await page.colorScheme('light');
  assert.equal(await page.eval(`document.querySelector('meta[name=theme-color]').content`), '#030308');
  assert.equal(await page.eval(`document.querySelectorAll('meta[name=theme-color]').length`), 1);
});

test('KM-015 AC06 FR06 Light survives a reload, lock and unlock, and opening offline; on the lock screen too', async () => {
  await page.colorScheme('dark');
  await pickMode('Sáng');
  await swControls(page);
  await page.reload();
  await page.waitFor(page.find('Mở khoá'));
  assert.equal(await mode(), 'light');
  await unlock(page);
  await page.click('Khoá');
  await page.waitFor(page.find('Mở khoá'));
  assert.equal(await mode(), 'light');
  await unlock(page);
  await page.setOffline(true);
  await page.reload();
  await page.waitFor(page.find('Mở khoá'));
  assert.equal(await mode(), 'light');
  assert.equal(await bg(), LIGHT_BG);
  await unlock(page);
  await page.setOffline(false);
  assert.deepEqual(JSON.parse(await stored()), { theme: 'galaxy', mode: 'light' });
});

test('KM-015 AC08 FR07 after a reload the first frame already has the chosen mode', async () => {
  await page.colorScheme('dark');
  await pickMode('Sáng');
  // What the document holds when it first parses the body: set by the classic script in <head>.
  await page.addInit(`document.addEventListener('DOMContentLoaded', () => { window.__modeAtParse = document.documentElement.dataset.mode; window.__bgAtParse = getComputedStyle(document.body).backgroundColor; }, { once: true });`);
  const frames = [];
  const onFrame = (msg) => {
    if (msg.method === 'Page.screencastFrame' && msg.sessionId === page.sessionId) {
      frames.push(msg.params.data);
      page.send('Page.screencastFrameAck', { sessionId: msg.params.sessionId }).catch(() => {});
    }
  };
  app.conn.onEvent(onFrame);
  await page.send('Page.startScreencast', { format: 'png', everyNthFrame: 1, maxWidth: 160, maxHeight: 100 });
  await page.reload();
  await page.waitFor(page.find('Mở khoá'));
  await new Promise((r) => setTimeout(r, 300));
  await page.send('Page.stopScreencast');
  assert.equal(await page.eval(`window.__modeAtParse`), 'light');
  assert.equal(await page.eval(`window.__bgAtParse`), LIGHT_BG);
  assert.ok(frames.length > 0, 'frames recorded');
  // Every frame recorded, first one included, has the light page colour at its corner; none is dark.
  const corners = await page.eval(`Promise.all(${JSON.stringify(frames)}.map((d) => new Promise((res) => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); const p = x.getImageData(1, img.height - 2, 1, 1).data; res([p[0], p[1], p[2]]); };
    img.onerror = () => res(null);
    img.src = 'data:image/png;base64,' + d;
  })))`);
  const dark = corners.filter((c) => c && c[0] + c[1] + c[2] < 3 * 128);
  assert.deepEqual(dark, [], `frames: ${JSON.stringify(corners.slice(0, 5))}`);
  await page.eval(`localStorage.setItem('keymesh.appearance', JSON.stringify({ theme: 'galaxy', mode: 'system' }))`);
  await page.reload();
  await unlock(page);
});

test('KM-015 AC09 FR08 a theme that is gone falls back to Ngân hà keeping the mode; damaged or cleared gives System', async () => {
  await page.colorScheme('dark');
  const errors = page.errors.length;
  await page.eval(`localStorage.setItem('keymesh.appearance', JSON.stringify({ theme: 'gone', mode: 'light' }))`);
  await page.reload();
  await page.waitFor(page.find('Mở khoá'));
  assert.equal(await theme(), 'galaxy');
  assert.equal(await mode(), 'light');
  await unlock(page);
  for (const raw of ['{not json', null]) {
    await page.eval(raw === null ? `localStorage.removeItem('keymesh.appearance')` : `localStorage.setItem('keymesh.appearance', ${JSON.stringify(raw)})`);
    await page.reload();
    await page.waitFor(page.find('Mở khoá'));
    assert.equal(await theme(), 'galaxy');
    assert.equal(await mode(), 'dark', 'System, with the OS dark');
    await unlock(page);
  }
  assert.equal(page.errors.length, errors, 'no error');
});

test('KM-015 AC11 FR10 Inter, four weights, Vietnamese, from this origin', async () => {
  await page.eval(`document.fonts.ready`);
  const weights = await page.eval(`Promise.all([400, 500, 600, 700].map(async (w) => { await document.fonts.load(w + ' 16px Inter', 'Đã khoá Mở khoá ệ ữ'); return document.fonts.check(w + ' 16px Inter', 'Đã khoá Mở khoá ệ ữ'); }))`);
  assert.deepEqual(weights, [true, true, true, true]);
  assert.match(await page.eval(`getComputedStyle(document.body).fontFamily`), /^Inter,/);
  const font = page.requests.filter((u) => u.endsWith('.woff2'));
  assert.ok(font.length > 0 && font.every((u) => new URL(u).origin === new URL(app.url).origin), font.join());
  // Values keep the monospace face (FR10).
  assert.match(await page.eval(`(() => { const s = document.createElement('span'); s.className = 'mono'; document.body.append(s); const f = getComputedStyle(s).fontFamily; s.remove(); return f; })()`), /^ui-monospace/);
});

test('KM-015 AC22 FR18 NFR03 only the scene moves, slowly; with reduced motion nothing does', async () => {
  await page.reducedMotion(false);
  const normal = await page.runningAnimations();
  assert.ok(normal.running.length > 0, 'the scene moves');
  for (const a of normal.running) {
    assert.ok(a.inScene, `${a.name} on ${a.target} is outside the scene`);
    assert.ok(a.duration >= 6000, `${a.name} on ${a.target}: ${a.duration} ms`);
  }
  await page.reducedMotion(true);
  for (const where of ['main', 'settings', 'lock']) {
    if (where === 'settings') await openSettings();
    if (where === 'lock') { await closeSettings(); await page.click('Khoá'); await page.waitFor(page.find('Mở khoá')); }
    const still = await page.runningAnimations();
    assert.deepEqual(still.running, [], where);
    assert.deepEqual(still.styled, [], where);
  }
  await unlock(page);
  await page.reducedMotion(false);
});

test('KM-015 AC28 NFR04 changing the mode shows within 200 ms (median of 5)', async () => {
  const runs = [];
  for (let i = 0; i < 5; i++) {
    await openSettings();
    const label = i % 2 ? 'Tối' : 'Sáng';
    runs.push(await page.eval(`new Promise((resolve) => {
      const want = ${JSON.stringify(label === 'Tối' ? DARK_BG : LIGHT_BG)};
      const t0 = performance.now();
      [...document.querySelectorAll('dialog[open] .mode-choice')].find((l) => l.textContent === ${JSON.stringify(label)}).click();
      const tick = () => getComputedStyle(document.body).backgroundColor === want ? requestAnimationFrame(() => resolve(performance.now() - t0)) : requestAnimationFrame(tick);
      tick();
    })`));
    await closeSettings();
  }
  const median = [...runs].sort((a, b) => a - b)[2];
  console.log(`# mode change ms: ${runs.map((x) => x.toFixed(0)).join(', ')} median ${median.toFixed(0)}`);
  assert.ok(median <= 200, `${median} ms`);
  await pickMode('Hệ thống');
});

test('KM-015 AC27 the mode can be changed with the keyboard alone, and focus stays visible', async () => {
  await page.colorScheme('dark');
  await page.tabTo('Cài đặt');
  await page.key('Enter', { text: '\r' });
  await page.waitFor(`document.querySelector('dialog[open]')`);
  await page.eval(`document.querySelector('dialog[open] .mode-choice input:checked').focus()`);
  assert.notEqual(await page.eval(`getComputedStyle(document.activeElement.closest('.mode-choice')).outlineStyle`), 'none');
  await page.key('ArrowRight', { vk: 39 });
  assert.equal(await page.eval(`document.activeElement.value`), 'dark');
  await page.key('ArrowRight', { vk: 39 });
  assert.equal(await page.eval(`document.activeElement.value`), 'light');
  assert.equal(await mode(), 'light');
  await page.eval(`document.querySelector('dialog[open] .theme-choice input').focus()`);
  assert.notEqual(await page.eval(`getComputedStyle(document.activeElement).outlineStyle`), 'none');
  await page.key('Escape');
  await page.waitFor(`!document.querySelector('dialog[open]')`);
  await pickMode('Hệ thống');
});
