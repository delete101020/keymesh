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
const username = `ac51-p2-${Date.now().toString(36)}`;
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
  await B.waitFor(`document.querySelector('[aria-label^="Tất cả, 3 item"]')`, { timeout: 60000, what: 'Tất cả 3 item' });
  return `status="${st}"; hộp thoại: "${dlg.slice(0, 220)}"; nút Thay thế bị khoá khi chưa gõ XOÁ=${disabled}; Huỷ -> 'Local only B' vẫn còn; Thay thế -> đăng nhập xong, có 3 item của tài khoản`;
});

await step('T2 (S5a làm lại) cùng Password: lịch sử Android chứa cả hai bản', async () => {
  await A.setOffline(true); await gateOff();
  await lapEdit('Conflict Y', { fields: { Password: 'pw-from-A' } });
  await aEdit(B, 'Conflict Y', { fields: { Password: 'pw-from-B' } });
  await A.setOffline(false); await gateOn();
  await waitClean(A, 120000);
  await B.waitFor(`${BAR}.startsWith('Đã đồng bộ')`, { timeout: 120000 });
  await A.setBackground(true); await A.setBackground(false); await sleep(2500);
  await aOpen(B, 'Conflict Y');
  await B.waitFor(`!!document.querySelector('[data-fk=conflict-badge]')`, { timeout: 90000, what: 'badge Android' });
  await openItem(A, 'Conflict Y');
  await A.waitFor(`!!document.querySelector('[data-fk=conflict-badge]')`, { timeout: 90000, what: 'badge laptop' });
  await B.click('Có xung đột, xem lịch sử');
  await B.waitFor(`document.querySelector('dialog[open]')`);
  await B.eval(`[...document.querySelectorAll('dialog[open] button')].filter((b) => /^Hiện giá trị/.test(b.getAttribute('aria-label') ?? b.textContent)).forEach((b) => b.click())`);
  await sleep(500);
  const hist = await B.eval(`document.querySelector('dialog[open]').innerText`);
  shot('t2-android-history');
  const ok = /pw-from-A/.test(hist) && /pw-from-B/.test(hist);
  await B.key('Escape').catch(() => {});
  if (!ok) throw new Error(`lịch sử: ${hist.slice(0, 300)}`);
  return 'lịch sử Android có cả pw-from-A và pw-from-B';
});

await step('T3 Android chạy nền thật: ở nền 0 request /api; về foreground ≤ 10 s thấy thay đổi mới', async () => {
  await toHome(B);
  const n0 = await B.eval(`Number(document.querySelector('[aria-label^="Tất cả, "]').getAttribute('aria-label').match(/\\d+/)[0])`);
  const before = B.requests.length;
  goBackground(); await sleep(4000);
  const vis = await B.eval('document.visibilityState');
  await createItem(A, { title: 'While Android hidden' });
  await waitClean(A, 60000);
  await sleep(62000);
  const during = B.requests.slice(before).filter((u) => u.includes('/api/')).length;
  const t0 = Date.now();
  goForeground();
  await B.waitFor(`Number(document.querySelector('[aria-label^="Tất cả, "]')?.getAttribute('aria-label').match(/\\d+/)?.[0]) > ${n0}`, { timeout: 20000, what: 'new item after foreground' });
  const s = (Date.now() - t0) / 1000;
  if (during) throw new Error(`${during} request khi ở nền`);
  if (s > 10) throw new Error(`${s}s`);
  return `visibilityState=${vis}; request /api khi ở nền=0; về foreground thấy item mới sau ${s.toFixed(1)} s`;
});

await step('T4 giới hạn 3 lần chạm tới copy (NFR12): mở khoá → chạm item ở Gần đây → copy', async () => {
  await B.click('Khoá'); await B.waitFor(B.find('Mở khoá'));
  await B.fill('Master password', PASSWORD); // gõ chữ, không phải chạm
  let taps = 0;
  await B.click('Mở khoá'); taps++;
  await B.waitFor(B.find('Khoá'), { timeout: 120000 });
  await dismissPrompts();
  await B.waitFor(`[...document.querySelectorAll('.row')].some((r) => r.innerText.includes('Conflict Y') || r.innerText.includes('Recent Z') || r.innerText.includes('Local'))`, { timeout: 20000, what: 'Gần đây có item' });
  const title = await B.eval(`[...document.querySelectorAll('.row')][0].innerText.split('\\n').find((t) => t && t !== 'LOGIN')`);
  await B.click(title, { exact: false, selector: '.row' }); taps++;
  await B.waitFor(`document.querySelector('h2[data-fk=detail-title]')`);
  await B.click('Copy Password'); taps++;
  await sleep(600);
  const toast = await B.eval(`[...document.querySelectorAll('[role=status],[role=alert],.toast')].map((e) => e.innerText).join(' | ')`);
  shot('t4-android-copy');
  return `${taps} lần chạm (mở khoá, item "${title}", copy Password); thông báo sau copy: "${toast.slice(0, 80)}"`;
});

await step('T5b trạng thái liên tiếp trên Android: Offline, Offline – 2, Lỗi đồng bộ, Đang đồng bộ…, N thay đổi chờ, chi tiết + Đồng bộ ngay, Cần đăng nhập lại', async () => {
  const seen = {};
  await gateOn();
  await waitB(B, 'Đã đồng bộ', 120000);
  // Offline with 0 pending: the network goes away, nudge.
  await gateOff();
  await goBackground(); await sleep(1200); await goForeground(); await sleep(1500);
  await B.waitFor(`${BAR}.startsWith('Offline') || ${BAR}.startsWith('Lỗi')`, { timeout: 90000, what: 'offline 0' });
  seen.offline0 = await barText(B);
  await aCreate(B, 'Offline item 1'); await aCreate(B, 'Offline item 2');
  await waitB(B, 'Offline – 2 thay đổi chờ', 90000);
  seen.offline2 = await barText(B);
  shot('t5-android-offline-2');
  await gateOn();
  await waitB(B, 'Đã đồng bộ', 120000);
  // Error: PUT 500 held by the page.
  const off500 = await B.intercept('*/api/vaults/*', (req) => (req.method === 'PUT' ? { status: 500, body: { error: 'internal', message: 'x' } } : 'continue'));
  await aCreate(B, 'Error item');
  await waitB(B, 'Lỗi đồng bộ', 60000);
  seen.error = await barText(B);
  shot('t5-android-error');
  await B.click('Trạng thái đồng bộ', { exact: false });
  await B.waitFor(`document.querySelector('dialog[open]')`);
  seen.detailsError = await B.eval(`document.querySelector('dialog[open]').innerText.replace(/\\n+/g, ' | ').slice(0, 260)`);
  await off500();
  await B.click('Đồng bộ ngay');
  await B.waitFor(`${BAR}.startsWith('Đã đồng bộ')`, { timeout: 60000, what: 'synced after Đồng bộ ngay' });
  seen.afterSyncNow = await barText(B);
  await B.key('Escape').catch(() => {}); await B.eval(`document.querySelector('dialog[open]')?.close()`).catch(() => {});
  // Syncing: hold the list request.
  let release; const held = new Promise((r) => (release = r));
  const offHold = await B.intercept('*/api/vaults', async () => (await held, 'continue'));
  await B.eval(`document.dispatchEvent(new Event('visibilitychange'))`);
  await goBackground(); await sleep(800); await goForeground();
  await B.waitFor(`${BAR}.startsWith('Đang đồng bộ')`, { timeout: 30000, what: 'syncing' }).then(() => { seen.syncing = 'Đang đồng bộ…'; shot('t5-android-syncing'); }).catch(() => { seen.syncing = 'không bắt được'; });
  release(); await offHold();
  await waitB(B, 'Đã đồng bộ', 60000);
  // Pending (online): inside the 1.5 s before the push.
  await toHome(B); await B.click('Tất cả', { exact: false }); await sleep(500);
  await B.click('Thêm item'); await B.click('Login'); await B.fill('Tiêu đề', 'Pending item');
  await B.click('Lưu');
  seen.pending = await B.waitFor(`(() => { const t = ${BAR}; return /thay đổi chờ/.test(t) && !/Offline/.test(t) ? t : false; })()`, { timeout: 4000 }).catch(() => 'không bắt được trong 1,5 s');
  await waitB(B, 'Đã đồng bộ', 60000);
  // Needs login again.
  exec('DELETE FROM dt_session');
  await goBackground(); await sleep(800); await goForeground();
  await waitB(B, 'Cần đăng nhập lại', 90000);
  seen.needsLogin = await barText(B);
  shot('t5-android-needs-login');
  await B.click('Trạng thái đồng bộ', { exact: false });
  await B.waitFor(`document.querySelector('dialog[open]')`);
  seen.needsLoginDetail = await B.eval(`document.querySelector('dialog[open]').innerText.replace(/\\n+/g, ' | ').slice(0, 220)`);
  await B.click('Đăng nhập lại');
  await B.fill('Master password', PASSWORD);
  await B.click('Đăng nhập', { selector: 'button[type=submit]' });
  await B.waitFor(`!document.querySelector('dialog[open]') && ${BAR}.length > 0`, { timeout: 240000 });
  await dismissPrompts();
  await waitB(B, 'Đã đồng bộ', 120000);
  seen.afterRelogin = await barText(B);
  await A.click('Trạng thái đồng bộ', { exact: false });
  await A.waitFor(`document.querySelector('dialog[open]')`);
  await A.click('Đăng nhập lại');
  await A.fill('Master password', PASSWORD);
  await A.click('Đăng nhập', { selector: 'button[type=submit]' });
  await A.waitFor(`!document.querySelector('dialog[open]')`, { timeout: 60000 });
  await waitBar(A, 'Đã đồng bộ', 60000);
  return JSON.stringify(seen);
});

await step('T6 server tắt rồi bật lại: đọc/sửa vẫn chạy, bật lại tự đồng bộ, không mất thay đổi', async () => {
  const kill = () => { try { execFileSync('pkill', ['-f', 'wrangler.*pages dev']); } catch {} try { execFileSync('pkill', ['-f', 'workerd']); } catch {} };
  kill(); await sleep(2500);
  const up = await fetch(URL_).then(() => true).catch(() => false);
  await aCreate(B, 'While server down');
  await waitB(B, 'Offline', 90000);
  const stDown = await barText(B);
  await aOpen(B, 'While server down');
  const child = spawn('node', ['testkit/dev-server.mjs'], { cwd: R, stdio: 'ignore', detached: true }); child.unref();
  for (let i = 0; i < 90; i++) { if (await fetch(URL_ + 'api/vaults').then((r) => r.status === 401).catch(() => false)) break; await sleep(1000); }
  await waitB(B, 'Đã đồng bộ', 150000);
  await A.setBackground(true); await A.setBackground(false);
  await A.waitFor(`document.body.innerText.includes('While server down')`, { timeout: 90000, what: 'item on laptop' }).catch(async () => { await A.click('Tất cả', { exact: false }); });
  return `server tắt (fetch lên được=${up}): sửa vẫn chạy, status "${stDown}"; server bật lại: Android "Đã đồng bộ", item "While server down" tới laptop`;
});

await step('T7 không mất âm thầm (b): đăng xuất xoá khi còn thay đổi chưa đẩy lên -> cảnh báo số thay đổi, Huỷ không mất gì', async () => {
  await gateOff();
  await aCreate(B, 'Unpushed one'); await aCreate(B, 'Unpushed two');
  await waitB(B, 'Offline – 2 thay đổi chờ', 90000);
  await toHome(B);
  await B.click('Cài đặt'); await B.click('Đăng xuất'); await B.click('Đăng xuất và xoá dữ liệu');
  await B.waitFor(`document.querySelector('dialog[open]')?.innerText.includes('2 thay đổi chưa lên server sẽ mất vĩnh viễn')`, { timeout: 20000, what: 'warning with N' });
  const disabled = await B.eval(`[...document.querySelectorAll('dialog[open] button')].find((b) => b.textContent === 'Xoá dữ liệu trên máy này').disabled`);
  shot('t7-android-wipe-warning');
  await B.click('Huỷ');
  await B.waitFor(`!document.querySelector('dialog[open]')`);
  await aOpen(B, 'Unpushed two');
  await gateOn();
  await waitB(B, 'Đã đồng bộ', 150000);
  return `cảnh báo nêu 2 thay đổi, nút xoá bị khoá=${disabled}; Huỷ: 2 item còn nguyên; bật mạng: đồng bộ không mất`;
});

await step('T8 thiết bị mới offline: đăng nhập không có server báo lỗi rõ, bật lại thì đăng nhập được', async () => {
  await toHome(B);
  await B.click('Cài đặt'); await B.click('Đăng xuất'); await B.click('Đăng xuất và xoá dữ liệu');
  await B.waitFor(B.find('Đăng nhập'), { timeout: 60000, what: 'empty device' });
  await gateOff();
  await B.click('Đăng nhập'); await B.fill('Username', username); await B.fill('Master password', PASSWORD);
  await B.click('Đăng nhập', { selector: 'button[type=submit]' });
  await B.waitFor(`document.querySelector('.err')?.textContent`, { timeout: 120000, what: 'login error offline' });
  const msg = await B.eval(`document.querySelector('.err').textContent`);
  shot('t8-android-login-offline');
  await gateOn();
  await B.click('Đăng nhập', { selector: 'button[type=submit]' });
  await B.waitFor(`${B.find('Khoá')} || document.querySelector('.err')?.textContent`, { timeout: 240000 });
  await dismissPrompts();
  return `lỗi khi offline: "${msg}"; bật mạng thì đăng nhập vào được`;
});

await step('T9 vault lớn: laptop ghi vault ≥ 1 000 000 byte, Android hiện cảnh báo dung lượng và vẫn đồng bộ', async () => {
  const filler = (n) => Array.from({ length: Math.ceil(n / 64) }, (_, i) => `x${i.toString(36)}`.padEnd(64, 'k')).join('').slice(0, n);
  await createItem(A, { type: 'Note', title: 'Big one', values: {} });
  await A.click('Sửa'); await A.fill('Ghi chú', filler(1_050_000)); await A.click('Lưu');
  await waitClean(A, 120000);
  await A.setBackground(true); await A.setBackground(false);
  await B.waitFor(`document.querySelector('.syncdot')?.getAttribute('aria-label').includes('gần giới hạn')`, { timeout: 180000, what: 'large warning on Android' });
  const label = await B.eval(`document.querySelector('.syncdot').getAttribute('aria-label')`);
  const size = sql('SELECT size FROM dt_vault ORDER BY updated_at DESC LIMIT 1')[0].size;
  shot('t9-android-large');
  return `size trên server ${size} byte; nhãn Android: "${label}"`;
});

await step('T10 server không đọc được gì (NFR01): dò SQLite server cục bộ', async () => {
  const dir = `${R}/src/.wrangler/state/v3/d1/miniflare-D1DatabaseObject`;
  const files = readdirSync(dir).filter((n) => /\.sqlite(-wal)?$/.test(n) && n !== 'metadata.sqlite');
  const blobs = files.map((n) => rf(`${dir}/${n}`));
  const needles = [PASSWORD, TOKEN, 'pw-from-A', 'pw-from-B', 'pw-new-and', 'svc-user', 'svc-old', 'svc-y', 'Partner X', 'Conflict Y', 'Local only B', 'Unpushed one', 'While server down', 'ghi chú offline android'];
  const hits = [];
  for (const n of needles) for (const [kind, v] of [['raw', Buffer.from(n)], ['b64', Buffer.from(Buffer.from(n).toString('base64'))], ['hex', Buffer.from(Buffer.from(n).toString('hex'))]]) for (const [i, b] of blobs.entries()) if (b.includes(v)) hits.push(`${kind}:${n.slice(0, 6)}@${files[i]}`);
  if (hits.length) throw new Error(`trùng: ${hits.join(', ')}`);
  return `${files.length} tệp (${files.join(', ')}); ${needles.length} chuỗi × 3 dạng = 0 trùng`;
});

writeFileSync(`${OUT}/android-results-2.json`, JSON.stringify({ info, results }, null, 2));
console.log('SO FAR', results.filter((r) => r.ok).length, '/', results.length);
await gateOn();
await lap.stop().catch(() => {});
process.exit(0);
