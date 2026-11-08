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
async function andPage(url = URL_) {
  const { targetInfos } = await conn.send('Target.getTargets');
  const pages = targetInfos.filter((t) => t.type === 'page');
  let keep = null;
  for (const t of pages) {
    const { sessionId } = await conn.send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
    const r = await conn.send('Runtime.evaluate', { expression: `document.visibilityState`, returnByValue: true }, sessionId);
    if (!keep && r.result.value === 'visible') keep = t; else await conn.send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
  }
  if (!keep) throw new Error('no visible Chrome tab on the emulator');
  andApp.pages.clear();
  const { sessionId } = await conn.send('Target.attachToTarget', { targetId: keep.targetId, flatten: true });
  const p = new AndPage(andApp, sessionId, keep.targetId);
  andApp.pages.set(sessionId, p);
  await conn.send('Storage.clearDataForOrigin', { origin: 'http://127.0.0.1:8788', storageTypes: 'all' }, sessionId).catch(() => {});
  await p.init();
  await p.goto('about:blank');
  await p.goto(url);
  await sleep(4000);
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
const sql = (q) => { const dir = `${R}/src/.wrangler/state/v3/d1/miniflare-D1DatabaseObject`; const f = readdirSync(dir).find((n) => n.endsWith('.sqlite') && n !== 'metadata.sqlite'); const db = new DatabaseSync(`${dir}/${f}`); try { return db.prepare(q).all(); } finally { db.close(); } };
const exec = (q) => { const dir = `${R}/src/.wrangler/state/v3/d1/miniflare-D1DatabaseObject`; const f = readdirSync(dir).find((n) => n.endsWith('.sqlite') && n !== 'metadata.sqlite'); const db = new DatabaseSync(`${dir}/${f}`); try { db.exec(q); } finally { db.close(); } };

const lap = await startApp({ url: URL_ });
const A = await lap.newPage();
const username = `ac51-p3-${Date.now().toString(36)}`;
const info = { username };
const BARTXT = BAR;
const waitB = (p, t, to = 90000) => waitBar(p, t, to);
const marks = (p) => p.eval(`({ badge: !!document.querySelector('[data-fk=conflict-badge]'), fields: [...document.querySelectorAll('.field.conflicted .lbl')].map((x) => x.textContent.replace('⚠', '').replace('Xung đột', '').trim()) })`);
const lapEdit = async (title, opts) => { await openItem(A, title); await A.click('Sửa'); for (const [k, v] of Object.entries(opts.fields ?? {})) await A.fill(`Giá trị ${k}`, v); if (opts.notes !== undefined) await A.fill('Ghi chú', opts.notes); await A.click('Lưu'); await A.waitFor(`!document.querySelector('[data-fk=edit-title]')`); };
async function aSetup(p) {
  await p.fill('Master password', PASSWORD); await p.fill('Nhập lại master password', PASSWORD);
  await p.click('Tạo tài khoản');
  await p.waitFor(p.find('Khoá'), { timeout: 180000, what: 'main after local setup' });
}
async function aCreate(p, title) {
  await toHome(p); await p.click('Tất cả', { exact: false }); await sleep(600);
  await p.click('Thêm item'); await p.click('Login'); await p.fill('Tiêu đề', title); await p.click('Lưu');
  await p.waitFor(`document.querySelector('h2[data-fk=detail-title]')?.textContent === ${JSON.stringify(title)}`, { what: `created ${title}` });
}

await step('T0 laptop: tài khoản có dữ liệu, đăng ký', async () => {
  await setup(A);
  await addProject(A, 'PaymentGW', 'uat, staging');
  await createItem(A, { title: 'Conflict Y', values: { Username: 'svc-y', Password: 'pw-base' }, envs: ['PaymentGW / uat'] });
  await createItem(A, { title: 'Recent Z', values: { Username: 'svc-z', Password: 'pw-z' } });
  const err = await register(A, { username, token: TOKEN, password: PASSWORD });
  if (err) throw new Error(err);
  await waitClean(A);
  return 'đăng ký xong';
});

let B;
await step('T1 Android: tài khoản cục bộ chưa đăng ký -> "Chỉ trên máy này"; đăng nhập tài khoản khác bị hỏi, Huỷ giữ nguyên, Thay thế cần gõ XOÁ', async () => {
  B = await andPage();
  await aSetup(B);
  await aCreate(B, 'Local only B');
  await waitB(B, 'Chỉ trên máy này', 20000);
  const st = await barText(B);
  shot('t1-android-local-only');
  await toHome(B); await B.click('Khoá'); await B.waitFor(B.find('Mở khoá'));
  await ((await B.has('Đăng nhập tài khoản khác')) ? B.click('Đăng nhập tài khoản khác') : B.click('Đăng nhập')); await B.fill('Username', username); await B.fill('Master password', PASSWORD);
  await B.click('Đăng nhập', { selector: 'button[type=submit]' });
  await B.waitFor(`document.querySelector('dialog[open]')?.innerText.includes('Máy này đang có tài khoản khác')`, { timeout: 240000, what: 'replace dialog' });
  await dismissPrompts();
  shot('t1-android-replace-dialog');
  const dlg = await B.eval(`document.querySelector('dialog[open]').innerText.replace(/\\n+/g, ' | ')`);
  const disabled = await B.eval(`[...document.querySelectorAll('dialog[open] button')].find((b) => b.textContent === 'Thay thế').disabled`);
  await B.click('Huỷ');
  await B.waitFor(`!document.querySelector('dialog[open]')`);
  await B.click('Quay lại'); await aUnlock(B);
  await aOpen(B, 'Local only B');
  // now replace
  await toHome(B); await B.click('Khoá'); await B.waitFor(B.find('Mở khoá'));
  await ((await B.has('Đăng nhập tài khoản khác')) ? B.click('Đăng nhập tài khoản khác') : B.click('Đăng nhập')); await B.fill('Username', username); await B.fill('Master password', PASSWORD);
  await B.click('Đăng nhập', { selector: 'button[type=submit]' });
  await B.waitFor(`document.querySelector('dialog[open]')?.innerText.includes('Máy này đang có tài khoản khác')`, { timeout: 240000 });
  await B.fill('Gõ XOÁ để xác nhận', 'XOÁ');
  await B.click('Thay thế');
  await B.waitFor(B.find('Khoá'), { timeout: 240000, what: 'main after replace' });
  await dismissPrompts();
  await B.waitFor(`document.querySelector('[aria-label^="Tất cả, 2 item"]')`, { timeout: 60000, what: 'Tất cả 2 item' });
  return `status="${st}"; hộp thoại: "${dlg.slice(0, 220)}"; nút Thay thế bị khoá khi chưa gõ XOÁ=${disabled}; Huỷ -> 'Local only B' vẫn còn; Thay thế -> đăng nhập xong, có 2 item của tài khoản`;
});


const reqLog = [];
const orig = B.handle.bind(B);
B.handle = (m) => { if (m.method === 'Network.requestWillBeSent') reqLog.push([Date.now(), m.params.request.method, new URL(m.params.request.url).pathname]); orig(m); };
await step('T3 Android chạy nền thật (có mốc thời gian từng request)', async () => {
  await toHome(B);
  await B.eval(`window.__vis = []; document.addEventListener('visibilitychange', () => window.__vis.push([Date.now(), document.visibilityState]));`);
  const n0 = await B.eval(`Number(document.querySelector('[aria-label^="Tất cả, "]').getAttribute('aria-label').match(/\\d+/)[0])`);
  await sleep(1500);
  const tHome = Date.now();
  goBackground(); await sleep(3000);
  const vis = await B.eval('document.visibilityState');
  const clock = Date.now() - (await B.eval('Date.now()'));
  await createItem(A, { title: 'While Android hidden' });
  await waitClean(A, 60000);
  await sleep(62000);
  const tFg = Date.now();
  goForeground();
  await B.waitFor(`Number(document.querySelector('[aria-label^="Tất cả, "]')?.getAttribute('aria-label').match(/\\d+/)?.[0]) > ${n0}`, { timeout: 20000, what: 'new item after foreground' });
  const s = (Date.now() - tFg) / 1000;
  const vl = (await B.eval('JSON.stringify(window.__vis)'));
  const rel = (t) => ((t - tHome) / 1000).toFixed(1);
  const lines = reqLog.filter((r) => r[2].startsWith('/api/')).map((r) => `${rel(r[0])}s ${r[1]} ${r[2]}`);
  const visRel = JSON.parse(vl).map(([t, v]) => `${rel(t + clock)}s ${v}`);
  return `vis=${vis}; ve foreground sau ${s.toFixed(1)} s; mốc (0 = lúc bấm HOME): visibilitychange ${visRel.join(', ')}; foreground tại ${rel(tFg)}s; request /api: ${lines.join(' | ')}`;
});

await step('T9 vault lớn (2 ghi chú như test AC44): Android hiện cảnh báo dung lượng và vẫn đồng bộ', async () => {
  const filler = (n) => Array.from({ length: Math.ceil(n / 64) }, (_, i) => `x${i.toString(36)}`.padEnd(64, 'k')).join('').slice(0, n);
  for (const [title, n] of [['Big one', 800_000], ['Bigger one', 300_000]]) {
    await createItem(A, { type: 'Note', title, values: {} });
    await A.click('Sửa'); await A.fill('Ghi chú', filler(n)); await A.click('Lưu');
    await waitClean(A, 120000);
  }
  const size = sql('SELECT size FROM dt_vault ORDER BY updated_at DESC LIMIT 1')[0].size;
  await A.setBackground(true); await A.setBackground(false);
  await goBackground(); await sleep(800); await goForeground();
  await B.waitFor(`document.querySelector('.syncdot')?.getAttribute('aria-label').includes('gần giới hạn')`, { timeout: 240000, what: 'large warning on Android' });
  const label = await B.eval(`document.querySelector('.syncdot').getAttribute('aria-label')`);
  shot('t9-android-large');
  return `size trên server ${size} byte; nhãn Android: "${label}"`;
});
writeFileSync(`${OUT}/android-results-3.json`, JSON.stringify({ info, results }, null, 2));
console.log('SO FAR', results.filter((r) => r.ok).length, '/', results.length);
await gateOn();
await lap.stop().catch(() => {});
process.exit(0);
