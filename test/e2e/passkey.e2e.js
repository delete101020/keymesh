// KM-007: unlock with a passkey, on Chrome with a virtual platform authenticator that has PRF. WebAuthn
// refuses an IP address as origin, so this file runs the app on localhost. The authenticator stands in for
// the platform; what only a real one can show is checked by hand on the simulators (implement.md).
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, setup, unlock, createItem, PASSWORD, READ_DB, READ_STORES } from '../../testkit/e2e/driver.mjs';

const MARK = 'ZQPASSKEYITEM';
const SECRET = 'pk-copy-secret';
let app;
let page;
before(async () => {
  app = await startApp({ host: 'localhost' });
  page = await app.newPage();
  await page.authenticator();
  await page.waitText('Tạo tài khoản');
  await setup(page);
  await page.click('Tất cả', { exact: false });
  await createItem(page, { title: MARK, values: { Username: 'me', Password: SECRET } });
});
after(async () => {
  const csp = await app.allCsp();
  await app.stop();
  assert.deepEqual(csp, [], 'AC31 no CSP violation in this file');
});

const MIN = 60000;
const jump = (p, ms) => p.eval(`(() => { const real = Date.now.bind(Date); const base = window.__skew ?? 0; window.__skew = base + ${ms}; if (!window.__patched) { window.__patched = true; Date.now = () => real() + window.__skew; } })()`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const READ_PASSKEY = `new Promise((resolve, reject) => {
  const o = indexedDB.open('keymesh');
  o.onsuccess = () => { const g = o.result.transaction('meta').objectStore('meta').get('passkey'); g.onsuccess = () => { o.result.close(); resolve(g.result ?? null); }; g.onerror = () => reject(g.error); };
})`;
const writePasskey = (p, record) => p.eval(`new Promise((resolve, reject) => {
  const o = indexedDB.open('keymesh');
  o.onsuccess = () => { const tx = o.result.transaction('meta', 'readwrite'); tx.objectStore('meta').put(${JSON.stringify(record)}, 'passkey'); tx.oncomplete = () => { o.result.close(); resolve(); }; tx.onerror = () => reject(tx.error); };
})`);
const readPasskey = (p = page) => p.eval(READ_PASSKEY);
const b64Len = (s) => Buffer.from(s, 'base64').length;
const knob = (p, k, v) => p.eval(`window.__webauthn.${k} = ${JSON.stringify(v)}`);

async function openSettings(p = page) {
  await p.click('Cài đặt');
  await p.waitFor(`document.querySelector('dialog[open]')`, { what: 'settings' });
}
async function closeDialog(p = page) {
  await p.click('Đóng');
  await p.waitFor(`!document.querySelector('dialog[open]')`, { what: 'dialog closed' });
}
// Credentials a test still needs; every other one goes before an enabling, as the virtual authenticator
// holds only three.
const keep = new Set();
async function prune() {
  const current = await readPasskey().catch(() => null);
  for (const c of await page.credentials()) {
    if (c.credentialId !== current?.credentialId && !keep.has(c.credentialId)) await page.removeCredential(c.credentialId);
  }
}
async function tryEnable(p = page, password = PASSWORD) {
  await prune();
  await openSettings(p);
  await p.fill('Master password để bật passkey', password);
  await p.click('Bật passkey');
}
async function enable(p = page) {
  await tryEnable(p);
  await p.waitText('Passkey đang bật trên thiết bị này.');
  await closeDialog(p);
}
async function disable(p = page) {
  await openSettings(p);
  await p.click('Tắt passkey');
  await p.waitText('Passkey đang tắt trên thiết bị này.');
  await closeDialog(p);
}
async function lockNow(p = page) {
  await p.click('Khoá');
  await p.waitFor(p.find('Mở khoá'), { what: 'lock screen' });
}
async function passkeyUnlock(p = page) {
  await p.click('Mở bằng passkey');
  await p.waitFor(p.find('Khoá'), { what: 'main screen' });
}
const hasPasskeyButton = (p = page) => p.has('Mở bằng passkey');
const gets = async (p = page) => (await p.webauthn()).get.length;
const creates = async (p = page) => (await p.webauthn()).create.length;

test('KM-007 AC32 NFR07 an account from before this epic: password opens as before, Settings says off', async () => {
  assert.equal(await readPasskey(), null);
  await openSettings();
  await page.waitText('Passkey đang tắt trên thiết bị này.');
  assert.equal(await page.has('Bật passkey'), true);
  await closeDialog();
  await lockNow();
  assert.equal(await hasPasskeyButton(), false);
  await unlock(page);
});

test('KM-007 AC04 FR02 a wrong password: says so, no credential is created, still off', async () => {
  await tryEnable(page, 'not the password');
  await page.waitText('Sai master password');
  assert.equal(await creates(), 0);
  assert.equal(await readPasskey(), null);
  assert.equal(await page.has('Tắt passkey'), false);
  await closeDialog();
});

test('KM-007 AC10 FR09 an authenticator without PRF: not supported, a leftover passkey is mentioned, nothing stored', async () => {
  await page.removeAuthenticator();
  await page.authenticator({ hasPrf: false });
  await tryEnable();
  await page.waitText('không hỗ trợ passkey');
  await page.waitText('passkey thừa trong danh sách của hệ điều hành');
  assert.equal(await readPasskey(), null);
  assert.equal(await page.has('Bật passkey'), true);
  await closeDialog();
  await page.removeAuthenticator();
  await page.authenticator();
});

test('KM-007 AC11 FR03 the check gives no PRF output, or a different one: off, not supported', async () => {
  for (const mode of ['drop', 'change']) {
    await knob(page, 'tamper', mode);
    const before = await gets();
    await tryEnable();
    await page.waitText('không hỗ trợ passkey');
    assert.equal(await gets(), before + 1, `${mode}: one check, no third prompt`);
    assert.equal(await readPasskey(), null, mode);
    await closeDialog();
  }
  await knob(page, 'tamper', null);
});

test('KM-007 AC12 FR10 cancelled at the first prompt, at the second, or the write fails: not on, nothing stored, can try again', async () => {
  for (const kind of ['create', 'get']) {
    await knob(page, 'fail', kind);
    await tryEnable();
    await page.waitText('Chưa bật được passkey');
    assert.equal(await readPasskey(), null, kind);
    await closeDialog();
  }
  await knob(page, 'fail', null);
  await page.eval(`(() => { const put = IDBObjectStore.prototype.put; window.__put = put; IDBObjectStore.prototype.put = function (v, k) { if (k === 'passkey') throw new DOMException('quota', 'QuotaExceededError'); return put.call(this, v, k); }; })()`);
  await tryEnable();
  await page.waitText('Lưu thất bại');
  assert.equal(await readPasskey(), null);
  await closeDialog();
  await page.eval(`IDBObjectStore.prototype.put = window.__put`);
  await enable();
  assert.notEqual(await readPasskey(), null, 'tried again, it works');
  await disable();
});

test('KM-007 AC03 AC05 AC08 FR03 FR08 enabled: Settings says on, the record has the shape of docs/03 §3, a passkey button opens it', async () => {
  const createsBefore = await creates();
  await enable();
  const w = await page.webauthn();
  const c = w.create[createsBefore];
  assert.deepEqual([c.attachment, c.uv, c.rpId, c.userName], ['platform', 'required', null, 'KeyMesh']);
  const record = await readPasskey();
  assert.deepEqual(Object.keys(record).sort(), ['credentialId', 'prfSalt', 'wrappedAccountKey']);
  assert.equal(b64Len(record.prfSalt), 32);
  assert.equal(b64Len(record.wrappedAccountKey.iv), 12);
  assert.equal(b64Len(record.wrappedAccountKey.ct), 48);
  await lockNow();
  assert.equal(await hasPasskeyButton(), true);
  const getsBefore = await gets();
  await passkeyUnlock();
  const g = (await page.webauthn()).get[getsBefore];
  assert.deepEqual(g.allow, [record.credentialId], 'AC08 only this credential');
  assert.equal(g.uv, 'required');
  await page.waitText(MARK);
});

test('KM-007 AC15 FR11 no prompt on its own: after a reload or an auto-lock, the password field is ready', async () => {
  await page.reload();
  await page.waitFor(page.find('Mở khoá'));
  await sleep(300);
  assert.equal(await gets(), 0);
  assert.equal(await page.has('Master password'), true);
  assert.equal(await hasPasskeyButton(), true);
  await passkeyUnlock();
  const n = await gets();
  await jump(page, 11 * MIN);
  await page.waitFor(page.find('Mở khoá'), { timeout: 3000 });
  await sleep(300);
  assert.equal(await gets(), n);
  await unlock(page);
});

test('KM-007 AC16 FR12 the same item, screen and copied value as with the password; auto-lock still applies', async () => {
  await app.grantClipboard();
  const seen = async () => {
    await page.click('Tất cả', { exact: false });
    await page.click(MARK);
    await page.click('Copy Password');
    await page.waitText('Sẽ xoá khỏi clipboard');
    return { text: await page.eval(`document.querySelector('.cols').innerText`), copied: await page.eval(`navigator.clipboard.readText()`) };
  };
  await lockNow();
  await unlock(page);
  const byPassword = await seen();
  await lockNow();
  await passkeyUnlock();
  const byPasskey = await seen();
  assert.equal(byPasskey.copied, SECRET);
  assert.deepEqual(byPasskey, byPassword);
  await jump(page, 11 * MIN);
  await page.waitFor(page.find('Mở khoá'), { timeout: 3000 });
  await unlock(page);
});

test('KM-007 AC06 AC20 FR05 FR06 FR16 off then on: new id, salt and user handle; off leaves nothing to open', async () => {
  const first = await readPasskey();
  keep.add(first.credentialId);
  await openSettings();
  await page.click('Tắt passkey');
  await page.waitText('vẫn còn trong danh sách của hệ điều hành');
  await closeDialog();
  assert.equal(await readPasskey(), null);
  await lockNow();
  assert.equal(await hasPasskeyButton(), false, 'AC20 no button');
  // AC20: the credential still answers with PRF, but there is no wrap on this device for it.
  const out = await page.eval(`navigator.credentials.get({ publicKey: { challenge: new Uint8Array(32), allowCredentials: [{ type: 'public-key', id: Uint8Array.from(atob(${JSON.stringify(first.credentialId)}), (c) => c.charCodeAt(0)) }], userVerification: 'required', extensions: { prf: { eval: { first: Uint8Array.from(atob(${JSON.stringify(first.prfSalt)}), (c) => c.charCodeAt(0)) } } } } }).then((c) => new Uint8Array(c.getClientExtensionResults().prf.results.first).length)`);
  assert.equal(out, 32);
  assert.equal(await readPasskey(), null);
  await unlock(page);
  await enable();
  const second = await readPasskey();
  assert.notEqual(second.credentialId, first.credentialId);
  assert.notEqual(second.prfSalt, first.prfSalt);
  const handles = (await page.credentials()).map((c) => c.userHandle);
  assert.equal(new Set(handles).size, handles.length, 'every enabling has its own user handle');
  assert.equal(handles.length, 2);
  keep.clear();
});

test('KM-007 AC07 FR06 FR17 a second enabling on the same authenticator leaves the first one working', async () => {
  const deviceA = await readPasskey();
  keep.add(deviceA.credentialId);
  await disable();
  await enable();
  assert.notEqual((await readPasskey()).credentialId, deviceA.credentialId);
  await lockNow();
  await writePasskey(page, deviceA);
  await page.reload();
  await page.waitFor(page.find('Mở bằng passkey'));
  await passkeyUnlock();
  await page.waitText(MARK);
  keep.clear();
});

test('KM-007 AC21 FR16 the delete fails: a save error, still on', async () => {
  await page.eval(`(() => { const del = IDBObjectStore.prototype.delete; window.__del = del; IDBObjectStore.prototype.delete = function (k) { if (k === 'passkey') throw new DOMException('fail', 'UnknownError'); return del.call(this, k); }; })()`);
  await openSettings();
  await page.click('Tắt passkey');
  await page.waitText('Lưu thất bại');
  assert.equal(await page.has('Tắt passkey'), true);
  assert.equal(await page.text().then((t) => t.includes('Passkey đang bật trên thiết bị này.')), true);
  assert.notEqual(await readPasskey(), null);
  await closeDialog();
  await page.eval(`IDBObjectStore.prototype.delete = window.__del`);
});

test('KM-007 AC17 FR14 dismissed: says passkey did not open, never "wrong password", still on, the password opens at once', async () => {
  // A dismissed or failed prompt ends in NotAllowedError. Not setUserVerified(false): after it Chrome's
  // virtual authenticator refuses every later call, even once set back to true.
  await lockNow();
  const before = await readPasskey();
  await knob(page, 'fail', 'get');
  await page.click('Mở bằng passkey');
  await page.waitText('Không mở được bằng passkey');
  assert.doesNotMatch(await page.text(), /Sai mật khẩu|Sai master password/);
  assert.deepEqual(await readPasskey(), before);
  assert.equal(await hasPasskeyButton(), true);
  await knob(page, 'fail', null);
  await unlock(page);
});

test('KM-007 AC19 FR14 a tampered wrap, or a wrap of another account key: passkey fails, nothing written, password opens', async () => {
  const good = await readPasskey();
  const ct = Buffer.from(good.wrappedAccountKey.ct, 'base64');
  ct[5] ^= 1;
  const tampered = { ...good, wrappedAccountKey: { ...good.wrappedAccountKey, ct: ct.toString('base64') } };
  // Another account key, wrapped under this credential's real PRF output.
  const foreign = await page.eval(`(async () => {
    const c = await import('/js/core/crypto.js');
    const b = await import('/js/core/bytes.js');
    const bin = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
    const cred = await navigator.credentials.get({ publicKey: { challenge: new Uint8Array(32), allowCredentials: [{ type: 'public-key', id: bin(${JSON.stringify(good.credentialId)}) }], userVerification: 'required', extensions: { prf: { eval: { first: bin(${JSON.stringify(good.prfSalt)}) } } } } });
    const prf = new Uint8Array(cred.getClientExtensionResults().prf.results.first);
    return c.wrapAccountKey(await c.generateAccountKey(), await c.deriveFromPrf(prf));
  })()`);
  await lockNow();
  for (const [name, record] of [['tampered', tampered], ['foreign', { ...good, wrappedAccountKey: foreign }]]) {
    await writePasskey(page, record);
    const disk = JSON.stringify([await page.eval(READ_DB), await readPasskey()]);
    await page.click('Mở bằng passkey');
    await page.waitText('Không mở được bằng passkey');
    assert.equal(await page.has('Mở khoá'), true, name);
    assert.equal(JSON.stringify([await page.eval(READ_DB), await readPasskey()]), disk, `${name}: nothing written`);
    await page.reload();
    await page.waitFor(page.find('Mở khoá'));
  }
  await writePasskey(page, good);
  await page.reload();
  await page.waitFor(page.find('Mở bằng passkey'));
  await unlock(page);
});

test('KM-007 AC18 FR15 the credential is gone: the message says to turn it off and on; doing so works again', async () => {
  await lockNow();
  await page.clearCredentials();
  await page.click('Mở bằng passkey');
  await page.waitText('tắt passkey và bật lại');
  assert.doesNotMatch(await page.text(), /Sai mật khẩu|Sai master password/);
  await unlock(page);
  await disable();
  await enable();
  await lockNow();
  await passkeyUnlock();
});

test('KM-007 AC13 FR21 locked while a prompt is open: the late answer writes nothing, the lock screen says why', async () => {
  await disable();
  for (const kind of ['create', 'get']) {
    await knob(page, 'hold', kind);
    await tryEnable();
    await page.waitFor(`window.__webauthn.waiting.length > 0`, { what: `${kind} held` });
    await jump(page, 11 * MIN);
    await page.waitFor(page.find('Mở khoá'), { timeout: 3000 });
    await page.eval(`window.__webauthn.release()`);
    await page.waitText('Chưa bật được passkey vì app đã khoá');
    await sleep(200);
    assert.equal(await readPasskey(), null, kind);
    assert.equal(await page.has('Mở khoá'), true, `${kind}: still locked`);
    assert.equal(await hasPasskeyButton(), false);
    await knob(page, 'hold', null);
    await unlock(page);
    await page.waitNoText('Chưa bật được passkey vì app đã khoá');
  }
});

test('KM-007 AC14 FR10 reloaded with the prompt still open: off, and the password opens', async () => {
  await knob(page, 'hold', 'get');
  await tryEnable();
  await page.waitFor(`window.__webauthn.waiting.length > 0`);
  await page.reload();
  await page.waitFor(page.find('Mở khoá'));
  assert.equal(await hasPasskeyButton(), false);
  assert.equal(await readPasskey(), null);
  await unlock(page);
  await enable();
});

test('KM-007 AC28 FR22 password and passkey together: the vault opens once, no error, no change lost', async () => {
  // The password wins while the prompt is open; the passkey answer comes after.
  await lockNow();
  await knob(page, 'hold', 'get');
  await page.click('Mở bằng passkey');
  await page.waitFor(`window.__webauthn.waiting.length > 0`);
  await unlock(page);
  await createItem(page, { title: 'AC28 one' });
  await page.eval(`window.__webauthn.release()`);
  await sleep(300);
  assert.equal(await page.has('Khoá'), true);
  await page.waitText('AC28 one');
  assert.doesNotMatch(await page.text(), /tab khác|Không mở được/);
  await knob(page, 'hold', null);

  // The passkey is already opening the vault when the password is sent: the tab lock is slow on purpose.
  await lockNow();
  await page.eval(`(() => { const l = navigator.locks; const req = l.request.bind(l); window.__slowLock = false; l.request = async (...a) => { if (window.__slowLock) await new Promise((r) => setTimeout(r, 800)); return req(...a); }; })()`);
  await knob(page, 'hold', 'get');
  await page.click('Mở bằng passkey');
  await page.waitFor(`window.__webauthn.waiting.length > 0`);
  await page.eval(`window.__slowLock = true; window.__webauthn.release()`);
  await knob(page, 'hold', null);
  await sleep(100);
  await page.fill('Master password', PASSWORD);
  await page.click('Mở khoá');
  await page.waitFor(page.find('Khoá'), { what: 'main screen' });
  await page.eval(`window.__slowLock = false`);
  assert.doesNotMatch(await page.text(), /tab khác|Không mở được/);
  await createItem(page, { title: 'AC28 two' });
  await lockNow();
  await unlock(page);
  await page.click('Tất cả', { exact: false });
  await page.waitText('AC28 one');
  await page.waitText('AC28 two');
  assert.deepEqual(page.errors, []);
});

test('KM-007 AC27 FR22 another tab has it open: the other-tab message, no prompt', async () => {
  await lockNow();
  const other = await app.newPage();
  await other.waitFor(other.find('Mở khoá'));
  await unlock(other);
  const n = await gets();
  await page.click('Mở bằng passkey');
  await page.waitText('tab khác');
  assert.equal(await gets(), n);
  await lockNow(other);
  await app.closePage(other);
  await passkeyUnlock();
});

test('KM-007 AC29 FR22 turned off in another tab: the old button says so and goes', async () => {
  await lockNow();
  const other = await app.newPage();
  await other.waitFor(other.find('Mở khoá'));
  await unlock(other);
  await disable(other);
  await lockNow(other);
  await app.closePage(other);
  const n = await gets();
  await page.click('Mở bằng passkey');
  await page.waitText('Passkey không còn bật trên thiết bị này');
  assert.equal(await hasPasskeyButton(), false);
  assert.equal(await gets(), n);
  await unlock(page);
  await enable();
});

test('KM-007 AC23 NFR04 enabling, unlocking and disabling send no request', async () => {
  const n = page.requests.length;
  await disable();
  await enable();
  await lockNow();
  await passkeyUnlock();
  assert.deepEqual(page.requests.slice(n), []);
});

test('KM-007 AC34 NFR09 from the PRF output to the main screen: no slower than the password road', async (t) => {
  // Measured in the page: for the passkey from the moment get() answers, for the password from submit.
  await page.eval(`(() => { const get = navigator.credentials.get.bind(navigator.credentials); navigator.credentials.get = async (o) => { const c = await get(o); window.__answered = performance.now(); return c; }; })()`);
  const mainShown = `new Promise((resolve) => { const o = new MutationObserver(() => { if (window.__find('Khoá')) { o.disconnect(); resolve(performance.now()); } }); o.observe(document.body, { childList: true, subtree: true }); })`;
  const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const byPasskey = [];
  const byPassword = [];
  for (let i = 0; i < 5; i++) {
    await lockNow();
    await page.eval(`void (window.__shown = ${mainShown})`);
    await page.click('Mở bằng passkey');
    byPasskey.push(await page.eval(`window.__shown.then((t) => t - window.__answered)`));
    await lockNow();
    await page.fill('Master password', PASSWORD);
    byPassword.push(await page.eval(`(() => { const shown = ${mainShown}; const t0 = performance.now(); window.__find('Mở khoá').click(); return shown.then((t) => t - t0); })()`));
  }
  t.diagnostic(`passkey: median ${median(byPasskey).toFixed(1)} ms, runs ${byPasskey.map((x) => x.toFixed(0)).join(', ')}`);
  t.diagnostic(`password: median ${median(byPassword).toFixed(1)} ms, runs ${byPassword.map((x) => x.toFixed(0)).join(', ')}`);
  assert.ok(median(byPasskey) <= median(byPassword), 'passkey is no slower than the password');
});

test('KM-007 AC30 NFR01 NFR03 no PRF output, password or plaintext on disk, in the DOM, the console, errors or URLs', async () => {
  const { prf } = await page.webauthn();
  assert.ok(prf.length > 0);
  const hex = prf.map((b) => Buffer.from(b, 'base64').toString('hex'));
  const needles = [...prf, ...hex, PASSWORD];
  const stores = await page.eval(READ_STORES);
  const dom = await page.domDump();
  const out = [page.console.join('\n'), page.errors.join('\n'), page.requests.join('\n')].join('\n');
  for (const n of needles) {
    assert.ok(!stores.includes(n), 'disk');
    assert.ok(!dom.includes(n), 'DOM');
    assert.ok(!out.includes(n), 'console, errors, URLs');
  }
  assert.ok(!stores.includes(SECRET) && !stores.includes(MARK), 'no plaintext on disk');
});

test('KM-007 AC25 FR21 on a phone: time hidden behind the prompt does not lock the app it opens; the next background does', async () => {
  await lockNow();
  await page.phone();
  await page.reload();
  await page.waitFor(page.find('Mở bằng passkey'));
  await knob(page, 'hold', 'get');
  await page.click('Mở bằng passkey');
  await page.waitFor(`window.__webauthn.waiting.length > 0`);
  await page.setBackground(true);
  await jump(page, 5 * MIN);
  await page.eval(`window.__webauthn.release()`);
  await knob(page, 'hold', null);
  // Under the background shield nothing counts as visible, so look for the main screen regardless.
  await page.waitFor(page.find('Khoá', { hidden: true }), { what: 'main screen' });
  await page.setBackground(false);
  await sleep(1300);
  assert.equal(await page.has('Khoá'), true, 'the prompt time did not count');
  await page.setBackground(true);
  await jump(page, 61 * 1000);
  await page.setBackground(false);
  await page.waitFor(page.find('Mở khoá'), { timeout: 3000, what: 'locked by the next background' });
});

test('KM-007 AC33 NFR08 NFR10 at 360×640 with touch: passkey, recent item, copy is three taps; new buttons ≥ 44 px', async () => {
  const size = (name) => page.eval(`(() => { const r = ${page.find(name)}.getBoundingClientRect(); return Math.min(r.width, r.height); })()`);
  assert.ok((await size('Mở bằng passkey')) >= 44);
  await page.eval(`(() => { window.__taps = 0; addEventListener('pointerdown', () => { window.__taps++; }, { capture: true }); })()`);
  const tap = async (name) => {
    const { x, y } = await page.eval(`(() => { const r = ${page.find(name)}.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, inView: r.top >= 0 && r.bottom <= innerHeight }; })()`);
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await sleep(40);
  };
  await tap('Mở bằng passkey');
  await page.waitFor(page.find('Khoá'));
  await page.waitFor(page.find(MARK));
  await tap(MARK);
  await page.waitFor(page.find('Copy Password'));
  await tap('Copy Password');
  await page.waitText('Sẽ xoá khỏi clipboard');
  assert.equal(await page.eval(`navigator.clipboard.readText()`), SECRET);
  assert.equal(await page.eval(`window.__taps`), 3);
  await page.shot('passkey-unlock-360');
  await openSettings();
  assert.ok((await size('Tắt passkey')) >= 44);
  await page.click('Tắt passkey');
  await page.waitFor(page.find('Bật passkey'));
  assert.ok((await size('Bật passkey')) >= 44);
  await page.shot('passkey-settings-360');
  await closeDialog();
  await lockNow();
});

test('KM-007 AC09 FR09 no WebAuthn in this browser: Settings says it cannot be used, no button on the lock screen', async () => {
  const p = await app.newPage('about:blank');
  await p.addInit(`delete window.PublicKeyCredential;`);
  await p.goto(app.url);
  await p.waitFor(p.find('Mở khoá'));
  assert.equal(await hasPasskeyButton(p), false);
  await unlock(p);
  await openSettings(p);
  await p.waitText('không dùng được passkey');
  assert.equal(await p.has('Bật passkey'), false);
  await closeDialog(p);
  await lockNow(p);
  await app.closePage(p);
});
