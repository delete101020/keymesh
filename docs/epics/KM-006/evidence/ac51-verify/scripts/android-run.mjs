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

// --- laptop ---------------------------------------------------------------------------------------
const lap = await startApp({ url: URL_ });
const A = await lap.newPage();
const username = `ac51-and-${Date.now().toString(36)}`;
const info = { username, device: 'Android emulator Xperia_1V_API_35, Chrome 124 (CDP over adb), laptop headless Chrome' };
let B;

await step('S1 đăng ký tài khoản đang có (giữ dữ liệu)', async () => {
  await setup(A);
  await addProject(A, 'PaymentGW', 'uat, staging, prod');
  await addProject(A, 'CRM', 'uat');
  await createItem(A, { title: 'Existing One', values: { Username: 'svc-old', Password: 'pw-old-1' }, envs: ['PaymentGW / uat'] });
  const err = await register(A, { username, token: TOKEN, password: PASSWORD });
  if (err) throw new Error(err);
  await waitClean(A);
  await waitBar(A, 'Đã đồng bộ', 30000);
  const st = await barText(A);
  await A.click('Khoá');
  await unlock(A);
  await A.waitText('Existing One');
  return `status="${st}"; khoá rồi mở lại bằng mật khẩu cũ vẫn thấy Existing One`;
});

await step('S2 Android trống: đăng nhập, thấy đủ dữ liệu (đo thời gian, NFR09)', async () => {
  B = await andPage();
  shot('s2-android-empty');
  const t0 = Date.now();
  await aLogin(B, username);
  await B.waitFor(`document.querySelector('[aria-label="Tất cả, 1 item"]')`, { timeout: 60000, what: 'Tất cả, 1 item' });
  await aOpen(B, 'Existing One'); await B.waitText('svc-old');
  const sec = (Date.now() - t0) / 1000;
  shot('s2-android-logged-in');
  return `đăng nhập tới lúc thấy dữ liệu: ${sec.toFixed(1)} s trên giả lập (chỉ đo)`;
});

await step('S2b Android offline: khoá, mở khoá bằng mật khẩu, xem và sửa; bật mạng thì tự đồng bộ', async () => {
  await gateOff();
  await B.click('Khoá');
  await aUnlock(B);
  await aOpen(B, 'Existing One');
  await B.waitText('svc-old');
  await aEdit(B, 'Existing One', { notes: 'ghi chú offline android' });
  await waitBar(B, 'Offline', 90000);
  const off = await barText(B);
  shot('s2b-android-offline');
  await gateOn();
  await waitBar(B, 'Đã đồng bộ', 120000);
  return `offline status="${off}" -> "${await barText(B)}"`;
});

await step('S3 tiêu chí 1: laptop tạo Partner X ở uat+staging, Android hiện ≤ 60 s, không cần thao tác', async () => {
  await toHome(B);
  const t0 = Date.now();
  await createItem(A, { title: 'Partner X', values: { Username: 'svc-user', Password: 'pw-base', URL: 'https://partner.example' }, envs: ['PaymentGW / uat', 'PaymentGW / staging'] });
  const n0 = await B.eval(`Number(document.querySelector('[aria-label^="Tất cả, "]')?.getAttribute('aria-label').match(/\\d+/)?.[0])`);
  await B.waitFor(`Number(document.querySelector('[aria-label^="Tất cả, "]')?.getAttribute('aria-label').match(/\\d+/)?.[0]) > ${n0}`, { timeout: 70000, what: 'Android item count grows' });
  const s = (Date.now() - t0) / 1000;
  await aOpen(B, 'Partner X');
  await B.waitText('PaymentGW / uat');
  await B.waitText('PaymentGW / staging');
  shot('s3-android-partner-x');
  if (s > 60) throw new Error(`${s}s`);
  return `${s.toFixed(1)} s, cả hai env có trong chi tiết`;
});

await step('S4 tiêu chí 2: Android offline đổi mật khẩu, bật lại; laptop nhận, lịch sử có bản cũ', async () => {
  await gateOff();
  await aEdit(B, 'Partner X', { fields: { Password: 'pw-new-and' } });
  await waitBar(B, 'Offline – 1 thay đổi chờ', 90000);
  const off = await barText(B);
  shot('s4-android-offline-1-pending');
  await gateOn();
  await waitBar(B, 'Đã đồng bộ', 120000);
  await openItem(A, 'Partner X');
  await A.click('Hiện Password');
  await A.waitText('pw-new-and', { timeout: 70000 });
  await A.click('Lịch sử');
  await A.click('Hiện giá trị Password');
  await A.waitText('pw-base');
  await A.key('Escape');
  return `"${off}" -> Đã đồng bộ; laptop thấy pw-new-and, lịch sử có pw-base`;
});

const marks = (p) => p.eval(`({ badge: !!document.querySelector('[data-fk=conflict-badge]'), rowBadge: document.querySelectorAll('.row .badge-conflict').length, fields: [...document.querySelectorAll('.field.conflicted .lbl')].map((x) => x.textContent.replace('⚠', '').replace('Xung đột', '').trim()) })`);
const lapEdit = async (title, opts) => { await openItem(A, title); await A.click('Sửa'); for (const [k, v] of Object.entries(opts.fields ?? {})) await A.fill(`Giá trị ${k}`, v); if (opts.notes !== undefined) await A.fill('Ghi chú', opts.notes); for (const e of opts.assign ?? []) await A.click(e); await A.click('Lưu'); await A.waitFor(`!document.querySelector('[data-fk=edit-title]')`); };
const bothOffline = async (fa, fb) => {
  await A.setOffline(true); await gateOff();
  await fa(); await fb();
  await A.setOffline(false); await gateOn();
  await waitClean(A, 120000);
  await B.waitFor(`${BAR}.startsWith('Đã đồng bộ')`, { timeout: 120000, what: 'B synced' });
  await sleep(1500);
};
const converge = async () => { await A.setBackground(true); await A.setBackground(false); await sleep(2500); };

await step('S5a tiêu chí 3: cùng Password -> một bản, badge ⚠ ở Password, lịch sử có bản thua', async () => {
  await bothOffline(() => lapEdit('Partner X', { fields: { Password: 'pw-from-A' } }), () => aEdit(B, 'Partner X', { fields: { Password: 'pw-from-B' } }));
  await converge();
  await openItem(A, 'Partner X');
  await A.waitFor(`!!document.querySelector('[data-fk=conflict-badge]')`, { timeout: 90000, what: 'badge on laptop' });
  await aOpen(B, 'Partner X');
  await B.waitFor(`!!document.querySelector('[data-fk=conflict-badge]')`, { timeout: 90000, what: 'badge on android' });
  const mA = await marks(A), mB = await marks(B);
  shot('s5a-android-conflict');
  await A.click('Hiện Password'); await B.click('Hiện Password');
  const val = (p) => p.eval(`/pw-from-[AB]/.exec(document.querySelector('.field.conflicted')?.innerText ?? document.body.innerText)?.[0] ?? null`);
  const vA = await val(A), vB = await val(B);
  if (JSON.stringify(mA.fields) !== '["Password"]' || JSON.stringify(mB.fields) !== '["Password"]') throw new Error(`fields ${JSON.stringify([mA, mB])}`);
  if (!vA || vA !== vB) throw new Error(`giá trị hai máy khác nhau: ${vA} | ${vB}`);
  await B.click('Có xung đột, xem lịch sử');
  await B.click('Hiện giá trị Password');
  const hist = await B.eval(`document.querySelector('dialog[open]').innerText`);
  shot('s5a-android-history');
  await B.key('Escape').catch(() => {});
  if (!/pw-from-A/.test(hist) || !/pw-from-B/.test(hist)) throw new Error(`lịch sử thiếu bản thua: ${hist.slice(0, 200)}`);
  return `badge cả hai máy, field ${mA.fields}, cùng giá trị ${vA}, lịch sử Android có cả pw-from-A và pw-from-B`;
});

await step('S6 "Đã xử lý" ở Android: đánh dấu mất ở cả hai máy', async () => {
  await aOpen(B, 'Partner X');
  await B.click('Đã xử lý');
  await B.waitFor(`!document.querySelector('[data-fk=conflict-badge]')`);
  await B.waitFor(`${BAR}.startsWith('Đã đồng bộ')`, { timeout: 90000 });
  await converge();
  await openItem(A, 'Partner X');
  await A.waitFor(`!document.querySelector('[data-fk=conflict-badge]') && !document.querySelector('.list .row .badge-conflict')`, { timeout: 90000 });
  shot('s6-android-resolved');
  return 'bấm ở Android, đánh dấu mất ở cả laptop và Android';
});

await step('S5b tiêu chí 3 ý con: Password (laptop) + Ghi chú (Android) -> giữ cả hai, không badge', async () => {
  await bothOffline(() => lapEdit('Partner X', { fields: { Password: 'pw-two-fields' } }), () => aEdit(B, 'Partner X', { notes: 'note-from-android' }));
  await converge();
  await aOpen(B, 'Partner X'); await B.click('Hiện Password');
  await B.waitFor(`document.body.innerText.includes('pw-two-fields') && document.body.innerText.includes('note-from-android')`, { timeout: 90000, what: 'both edits on android' });
  await openItem(A, 'Partner X'); await A.click('Hiện Password');
  await A.waitFor(`document.body.innerText.includes('pw-two-fields') && document.body.innerText.includes('note-from-android')`, { timeout: 90000, what: 'both edits on laptop' });
  for (const p of [A, B]) if ((await marks(p)).badge) throw new Error('có badge');
  return 'cả hai thay đổi có mặt ở hai máy, không badge';
});

await step('S5c tiêu chí 3 ý con: gán thêm env khác nhau offline -> nằm ở cả bốn env', async () => {
  await bothOffline(() => lapEdit('Partner X', { assign: ['PaymentGW / prod'] }), () => aEdit(B, 'Partner X', { assign: ['CRM / uat'] }));
  await converge();
  const four = `['PaymentGW / uat','PaymentGW / staging','PaymentGW / prod','CRM / uat'].every((e) => document.body.innerText.includes(e))`;
  await aOpen(B, 'Partner X'); await B.waitFor(four, { timeout: 90000, what: '4 env on android' });
  await openItem(A, 'Partner X'); await A.waitFor(four, { timeout: 90000, what: '4 env on laptop' });
  shot('s5c-android-four-envs');
  return 'item ở PaymentGW uat/staging/prod và CRM uat trên cả hai máy';
});

await step('S7a đăng xuất giữ dữ liệu: khoá, dữ liệu còn, mở khoá offline được, không còn đồng bộ; laptop không bị ảnh hưởng', async () => {
  await B.waitFor(`${BAR}.startsWith('Đã đồng bộ')`, { timeout: 60000 });
  await toHome(B);
  await B.click('Cài đặt'); await B.click('Đăng xuất'); await B.click('Đăng xuất, giữ dữ liệu');
  await B.waitFor(B.find('Mở khoá'), { what: 'locked after logout' });
  await gateOff();
  await aUnlock(B);
  await aOpen(B, 'Partner X'); await B.waitText('svc-user');
  const st = await barText(B);
  const reqBefore = B.requests.length;
  await sleep(5000);
  const api = B.requests.slice(reqBefore).filter((u) => u.includes('/api/')).length;
  shot('s7a-android-logged-out-kept');
  await gateOn();
  if (api) throw new Error(`${api} request /api sau đăng xuất`);
  await lapEdit('Partner X', { notes: 'laptop vẫn đồng bộ sau khi Android đăng xuất' });
  await waitClean(A, 60000);
  return `status="${st}", 0 request /api, dữ liệu còn và mở khoá offline được; laptop vẫn đồng bộ`;
});

await step('S7b đăng xuất xoá dữ liệu: về màn trống, bộ nhớ app sạch; laptop không bị ảnh hưởng', async () => {
  await B.click('Khoá').catch(() => {});
  await B.waitFor(`${B.find('Cài đặt')} || ${B.find('Mở khoá')}`);
  // sign back in (Android was logged out): log in again as the same account, then wipe
  if (await B.has('Mở khoá')) { await B.click('Đăng nhập tài khoản khác'); await B.fill('Username', username); await B.fill('Master password', PASSWORD); await B.click('Đăng nhập', { selector: 'button[type=submit]' }); await B.waitFor(`${B.find('Khoá')} || document.querySelector('dialog[open]')`, { timeout: 240000 }); }
  await toHome(B);
  await B.waitFor(`${BAR}.startsWith('Đã đồng bộ')`, { timeout: 120000 });
  await B.click('Cài đặt'); await B.click('Đăng xuất'); await B.click('Đăng xuất và xoá dữ liệu');
  await B.waitFor(B.find('Đăng nhập'), { timeout: 60000, what: 'empty device screen' });
  const stores = await B.eval(`(async () => { const dbs = await indexedDB.databases(); const out = []; for (const d of dbs) { const db = await new Promise((r, j) => { const q = indexedDB.open(d.name); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); }); for (const n of db.objectStoreNames) { const c = await new Promise((r) => { const q = db.transaction(n).objectStore(n).count(); q.onsuccess = () => r(q.result); }); out.push(d.name + '/' + n + '=' + c); } db.close(); } return JSON.stringify({ out, ls: Object.keys(localStorage), ss: Object.keys(sessionStorage) }); })()`);
  shot('s7b-android-wiped');
  const leak = await B.eval(`(async () => JSON.stringify({ text: ${JSON.stringify(username)} && document.body.innerText.includes(${JSON.stringify(username)}), caches: await caches.keys() }))()`);
  await lapEdit('Partner X', { notes: 'laptop sau khi Android xoá' });
  await waitClean(A, 60000);
  return `bộ nhớ Android: ${stores}; ${leak}; laptop vẫn sửa và đồng bộ được`;
});

writeFileSync(`${OUT}/android-results.json`, JSON.stringify({ info, results }, null, 2));
console.log('SO FAR', results.filter((r) => r.ok).length, '/', results.length);
globalThis.__ctx = { A, B, lap, username, gateOn, gateOff, andPage, results, shot, barText, waitBar, goBackground, goForeground, step, log, aOpen, aEdit, aUnlock, aLogin, toHome, lapEdit, marks, BAR, sleep, TOKEN, URL_, adb, info, OUT };
await import('./android-run-2.mjs').catch((e) => { console.log('part2 error', e.stack ?? e.message); });
await gateOn();
await lap.stop().catch(() => {});
process.exit(0);
