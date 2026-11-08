// AC51 verifier run: laptop (headless Chrome) + Chrome on the Android emulator, real wrangler server on 8788.
// The Android side is driven over CDP (adb forward), Android's network is cut by stopping its own device gate,
// background/foreground are real (HOME key + am start). Test data only.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Connection } from '/Users/kingfisher/Projects/Me/keymesh/testkit/e2e/cdp.mjs';
import { Page, startApp, addProject, createItem, setup, unlock, PASSWORD } from '/Users/kingfisher/Projects/Me/keymesh/testkit/e2e/driver.mjs';
import { startGate } from '/Users/kingfisher/Projects/Me/keymesh/testkit/device-gate.mjs';
import { login, register, newUsername, waitClean, editItem, openItem, READ_DB_ALL } from '/Users/kingfisher/Projects/Me/keymesh/testkit/sync-devices.mjs';

const R = '/Users/kingfisher/Projects/Me/keymesh';
const OUT = '/private/tmp/claude-501/-Users-kingfisher-Projects-Me-keymesh/9094f60d-e5c5-42ff-b75a-f4c28809540d/scratchpad/ac51';
const URL_ = 'http://127.0.0.1:8788/';
const TOKEN = readFileSync(`${R}/src/.dev.vars`, 'utf8').match(/^REGISTRATION_TOKEN=(.*)$/m)[1].trim();
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const log = (id, ok, detail = '') => { results.push({ id, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${detail}`); };
const step = async (id, fn) => { try { const d = await fn(); log(id, true, d ?? ''); } catch (e) { log(id, false, String(e.message).slice(0, 400)); } };
const shot = (name) => { try { writeFileSync(`${OUT}/${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 })); } catch {} };

// --- Android connection -------------------------------------------------------------------------
adb('forward', 'tcp:9222', 'localabstract:chrome_devtools_remote');
const ver = await (await fetch('http://127.0.0.1:9222/json/version')).json();
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
const conn = new Connection(ws);
class AndPage extends Page {
  async calib() {
    await this.eval(`window.__cy = null; if (!window.__cal) { window.__cal = true; document.addEventListener('mousemove', (e) => { window.__cy = e.clientY; window.__cx = e.clientX; }, true); }`);
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 100, y: 300 });
    await sleep(60);
    const cy = await this.eval('window.__cy');
    return cy === null ? 0 : 300 - cy;
  }
  async click(name, opts) {
    const typing = await this.eval(`(() => { const a = document.activeElement; if (a && /INPUT|TEXTAREA/.test(a.tagName)) { a.blur(); return true; } return false; })()`);
    if (typing) await sleep(700);
    await this.waitFor(this.find(name, opts), { what: `control "${name}"` });
    const inView = () => this.eval(`(() => { const r = ${this.find(name, opts)}.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`);
    if (!(await inView())) { await this.eval(`${this.find(name, opts)}.scrollIntoView({ block: 'center' })`); await sleep(700); }
    const off = await this.calib();
    const { x, y } = await this.eval(`(() => { const el = ${this.find(name, opts)}; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    const yy = y + off;
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: yy });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y: yy, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y: yy, button: 'left', clickCount: 1 });
    await sleep(40);
  }
}
const andApp = { conn, pages: new Map(), cspSeen: [], url: URL_ };
conn.onEvent((m) => andApp.pages.get(m.sessionId)?.handle(m));
async function andPage() {
  const { targetInfos } = await conn.send('Target.getTargets');
  let keep = null;
  for (const t of targetInfos.filter((t) => t.type === 'page')) {
    const { sessionId } = await conn.send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
    const r = await conn.send('Runtime.evaluate', { expression: `document.visibilityState`, returnByValue: true }, sessionId);
    if (!keep && r.result.value === 'visible') keep = t;
  }
  if (!keep) throw new Error('không có tab hiển thị');
  const { sessionId } = await conn.send('Target.attachToTarget', { targetId: keep.targetId, flatten: true });
  const p = new AndPage(andApp, sessionId, keep.targetId);
  andApp.pages.set(sessionId, p);
  await p.init();
  await p.send('Emulation.setFocusEmulationEnabled', { enabled: false });
  await p.reload();
  await sleep(3000);
  return p;
}
// Android's own gate: stop = this device loses the server; start = it is back.
let gate = null;
adb('reverse', 'tcp:8788', 'tcp:8790');
const gateOn = async () => { if (!gate) gate = await startGate({ listen: 8790, target: 8788 }); };
const gateOff = async () => { if (gate) { await gate.stop(); gate = null; } };
await gateOn();
// Real background/foreground on the emulator.
const goBackground = () => adb('shell', 'input', 'keyevent', 'KEYCODE_HOME');
const goForeground = () => adb('shell', 'am', 'start', '-n', 'com.android.chrome/com.google.android.apps.chrome.Main');

const BAR = `((document.querySelector('.syncbar [role=status]')?.textContent ?? document.querySelector('.syncdot')?.getAttribute('aria-label') ?? '').replace(/^Trạng thái đồng bộ: /, '').replace(/\\. Mở chi tiết$/, ''))`;
const barText = (p) => p.eval(BAR);
const waitBar = (p, text, timeout = 90000) => p.waitFor(`${BAR}.startsWith(${JSON.stringify(text)})`, { what: `status "${text}"`, timeout });


// --- mobile helpers (phone layout: home -> list -> detail -> edit; Back = history.back) ----------------
const isHome = (p) => p.eval(`(() => { const e = document.querySelector('[aria-label^="Tất cả, "]'); return !!e && e.getBoundingClientRect().height > 0; })()`);
async function toHome(p) {
  for (let i = 0; i < 6 && !(await isHome(p)); i++) { await p.eval('history.back()'); await sleep(500); }
  if (!(await isHome(p))) throw new Error('không về được màn hình chính');
}
async function aOpen(p, title) {
  const rowSel = `[...document.querySelectorAll('.row')].some((r) => r.innerText.includes(${JSON.stringify(title)}) && r.getBoundingClientRect().height > 0)`;
  for (let attempt = 0; attempt < 4; attempt++) {
    await toHome(p);
    if (!(await p.eval(rowSel))) {
      await p.click('Tất cả', { exact: false });
      await p.waitFor(rowSel, { timeout: 4000 }).catch(() => {});
    }
    if (await p.eval(rowSel)) {
      await p.click(title, { exact: false, selector: '.row' });
      if (await p.waitFor(`document.querySelector('h2[data-fk=detail-title]')?.textContent === ${JSON.stringify(title)}`, { timeout: 4000 }).catch(() => false)) return;
    }
  }
  throw new Error(`không mở được "${title}" trên Android: ${(await p.text()).slice(0, 200)}`);
}
async function aEdit(p, title, { fields = {}, notes, assign = [] } = {}) {
  await aOpen(p, title);
  await p.click('Sửa');
  for (const [k, v] of Object.entries(fields)) await p.fill(`Giá trị ${k}`, v);
  if (notes !== undefined) await p.fill('Ghi chú', notes);
  for (const e of assign) await p.click(e);
  await p.click('Lưu');
  await p.waitFor(`!document.querySelector('[data-fk=edit-title]')`, { what: 'saved' });
}
async function aUnlock(p, timeout = 120000) {
  await p.fill('Master password', PASSWORD);
  await p.click('Mở khoá');
  await p.waitFor(p.find('Khoá'), { timeout, what: 'main after unlock' });
  await dismissPrompts();
}
async function aLogin(p, user) {
  await p.click('Đăng nhập');
  await p.fill('Username', user);
  await p.fill('Master password', PASSWORD);
  await p.click('Đăng nhập', { selector: 'button[type=submit]' });
  await p.waitFor(`${p.find('Khoá')} || document.querySelector('dialog[open]') || document.querySelector('.err')?.textContent`, { timeout: 240000, what: 'login answered' });
  await dismissPrompts();
  if (await p.eval(`!!document.querySelector('.err')?.textContent`)) throw new Error(await p.eval(`document.querySelector('.err').textContent`));
}
async function dismissPrompts() {
  for (let i = 0; i < 4; i++) {
    let xml = '';
    try { adb('shell', 'uiautomator', 'dump', '/sdcard/u.xml'); xml = adb('shell', 'cat', '/sdcard/u.xml'); } catch {}
    if (!/Save password|Chrome notifications|Update Chrome|Install KeyMesh/.test(xml)) return;
    adb('shell', 'input', 'swipe', '540', '330', '540', '40', '150');
    await sleep(900);
  }
}
const text = (p) => p.eval('document.body.innerText');


import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync as rf } from 'node:fs';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
const sql = (q) => { const dir = `${R}/src/.wrangler/state/v3/d1/miniflare-D1DatabaseObject`; const f = readdirSync(dir).find((n) => n.endsWith('.sqlite') && n !== 'metadata.sqlite'); const db = new DatabaseSync(`${dir}/${f}`); try { return db.prepare(q).all(); } finally { db.close(); } };
const exec = (q) => { const dir = `${R}/src/.wrangler/state/v3/d1/miniflare-D1DatabaseObject`; const f = readdirSync(dir).find((n) => n.endsWith('.sqlite') && n !== 'metadata.sqlite'); const db = new DatabaseSync(`${dir}/${f}`); try { db.exec(q); } finally { db.close(); } };


const lap = await startApp({ url: URL_ });
const A = await lap.newPage();
const username = process.argv[2];
const lapEdit = async (title, opts) => { await openItem(A, title); await A.click('Sửa'); for (const [k, v] of Object.entries(opts.fields ?? {})) await A.fill(`Giá trị ${k}`, v); await A.click('Lưu'); await A.waitFor(`!document.querySelector('[data-fk=edit-title]')`); };
let B;
await step('P1 app đã cài (WebappActivity, standalone): mở khoá, thấy dữ liệu, đồng bộ', async () => {
  B = await andPage();
  const info = await B.eval(`JSON.stringify({ standalone: matchMedia('(display-mode: standalone)').matches, secure: isSecureContext, sw: !!navigator.serviceWorker.controller, url: location.href })`);
  const activity = adb('shell', 'dumpsys', 'window').split('\n').filter((l) => /mCurrentFocus/.test(l)).join('').trim();
  shot('p1-installed-app');
  if (await B.has('Mở khoá')) await aUnlock(B);
  await waitBar(B, 'Đã đồng bộ', 120000);
  return `${info}; ${activity}; status "${await barText(B)}"`;
});
await step('P2 laptop đăng nhập cùng tài khoản; item laptop tạo hiện trong app đã cài ≤ 60 s', async () => {
  await A.click('Đăng nhập');
  await A.fill('Username', username); await A.fill('Master password', PASSWORD);
  await A.click('Đăng nhập', { selector: 'button[type=submit]' });
  await A.waitFor(A.find('Khoá'), { timeout: 60000 });
  await toHome(B);
  const n0 = await B.eval(`Number(document.querySelector('[aria-label^="Tất cả, "]').getAttribute('aria-label').match(/\\d+/)[0])`);
  const t0 = Date.now();
  await createItem(A, { title: 'From laptop to installed app', values: { Password: 'pw-pwa-1' } });
  await B.waitFor(`Number(document.querySelector('[aria-label^="Tất cả, "]')?.getAttribute('aria-label').match(/\\d+/)?.[0]) > ${n0}`, { timeout: 70000, what: 'item reaches installed app' });
  const s = (Date.now() - t0) / 1000;
  if (s > 60) throw new Error(`${s}s`);
  return `${s.toFixed(1)} s`;
});
await step('P3 app đã cài offline: sửa, "Offline – 1 thay đổi chờ", bật mạng thì laptop nhận', async () => {
  await gateOff();
  await aEdit(B, 'From laptop to installed app', { fields: { Password: 'pw-pwa-offline' } });
  await waitBar(B, 'Offline – 1 thay đổi chờ', 90000);
  const off = await barText(B);
  shot('p3-installed-offline');
  await gateOn();
  await waitBar(B, 'Đã đồng bộ', 120000);
  await A.setBackground(true); await A.setBackground(false);
  await openItem(A, 'From laptop to installed app'); await A.click('Hiện Password');
  await A.waitText('pw-pwa-offline', { timeout: 70000 });
  return `"${off}" -> Đã đồng bộ; laptop thấy pw-pwa-offline`;
});
await step('P4 app đã cài: đăng xuất giữ dữ liệu rồi mở khoá offline', async () => {
  await toHome(B); await B.click('Cài đặt'); await B.click('Đăng xuất'); await B.click('Đăng xuất, giữ dữ liệu');
  await B.waitFor(B.find('Mở khoá'));
  await gateOff();
  await aUnlock(B);
  await aOpen(B, 'From laptop to installed app'); await B.waitText('Sửa');
  const st = await barText(B);
  await gateOn();
  return `status="${st}", dữ liệu còn, mở khoá offline được`;
});
writeFileSync(`${OUT}/android-results-pwa.json`, JSON.stringify({ results }, null, 2));
console.log('SO FAR', results.filter((r) => r.ok).length, '/', results.length);
await lap.stop().catch(() => {});
process.exit(0);
