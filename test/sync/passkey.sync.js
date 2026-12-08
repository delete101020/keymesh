// KM-007 on KM-006 (Concern 13, KM-006 spec Concern 6): with a real passkey on a virtual authenticator, the
// record never goes to the server, wiping the device takes it away, and replacing the account turns it off.
// Runs on localhost, since WebAuthn refuses an IP address as origin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from '../../testkit/e2e/driver.mjs';
import { startServer } from '../../testkit/wrangler-server.mjs';
import { PASSWORD, READ_STORES, REGISTRATION_TOKEN, createItem, login, newUsername, register, setup, unlock, waitClean } from '../../testkit/sync-devices.mjs';

let server;
let app;
let page;
const bodies = [];
test.before(async () => {
  server = await startServer();
  app = await startApp({ url: server.url, host: 'localhost' });
  page = await app.newPage();
  await page.authenticator();
  await page.intercept('*/api/*', (req) => {
    bodies.push(`${req.url}\n${req.body ?? ''}`);
    return 'continue';
  });
});
test.after(async () => {
  const csp = await app?.allCsp();
  await app?.stop();
  await server?.stop();
  assert.deepEqual(csp, [], 'no CSP violation');
});

const READ_PASSKEY = `new Promise((resolve) => {
  const o = indexedDB.open('keymesh');
  o.onsuccess = () => { const g = o.result.transaction('meta').objectStore('meta').get('passkey'); g.onsuccess = () => { o.result.close(); resolve(g.result ?? null); }; };
})`;

async function enable() {
  await page.click('Cài đặt');
  await page.fill('Master password để bật passkey', PASSWORD);
  await page.click('Bật passkey');
  await page.waitText('Passkey đang bật trên thiết bị này.');
  await page.click('Đóng');
  await page.waitFor(`!document.querySelector('dialog[open]')`);
}
async function lockAndPasskey() {
  await page.click('Khoá');
  await page.waitFor(page.find('Mở bằng passkey'));
  await page.click('Mở bằng passkey');
  await page.waitFor(page.find('Khoá'), { what: 'main screen' });
}

let username;

test('KM-007 FR17 KM-006 FR14 a registered account with a passkey: it unlocks, syncs, and the record never leaves in a request', async () => {
  await page.waitText('Tạo tài khoản');
  await setup(page);
  username = newUsername('pk');
  assert.equal(await register(page, { username, token: REGISTRATION_TOKEN, password: PASSWORD }), '');
  await enable();
  await createItem(page, { title: 'With a real passkey' });
  await waitClean(page);
  await lockAndPasskey();
  await page.waitText('With a real passkey');
  await waitClean(page);
  const record = await page.eval(READ_PASSKEY);
  const sent = bodies.join('\n');
  assert.ok(bodies.length > 0);
  for (const v of [record.credentialId, record.prfSalt, record.wrappedAccountKey.ct, record.wrappedAccountKey.iv]) assert.ok(!sent.includes(v));
});

test('KM-007 Concern 13 KM-006 FR13 wiping the device takes the passkey record with it and says the OS keeps the passkey', async () => {
  const record = await page.eval(READ_PASSKEY);
  await page.click('Cài đặt');
  await page.click('Đăng xuất');
  await page.click('Đăng xuất và xoá dữ liệu');
  await page.waitFor(page.find('Tạo tài khoản'), { what: 'empty-device screen', timeout: 30000 });
  await page.waitText('Passkey đã lưu trong hệ điều hành');
  const stores = await page.eval(READ_STORES);
  for (const v of [record.credentialId, record.prfSalt, record.wrappedAccountKey.ct]) assert.ok(!stores.includes(v));
  assert.equal((await page.credentials()).length, 1, 'the credential is still in the authenticator; the app cannot remove it');
  // A new account on this device starts with passkey off.
  await setup(page);
  await page.click('Cài đặt');
  await page.waitText('Passkey đang tắt trên thiết bị này.');
  await page.click('Đóng');
  await page.click('Khoá');
  await page.waitFor(page.find('Mở khoá'));
  assert.equal(await page.has('Mở bằng passkey'), false);
  await unlock(page);
});

test('KM-007 Concern 13 KM-006 FR09 replacing the account on this device turns the passkey off', async () => {
  await enable();
  await page.click('Khoá');
  await page.waitFor(page.find('Mở bằng passkey'));
  assert.equal(await login(page, { username, password: PASSWORD }), 'choose');
  await page.fill('Gõ XOÁ để xác nhận', 'XOÁ');
  await page.click('Thay thế');
  await page.waitFor(page.find('Khoá'), { what: 'main screen', timeout: 30000 });
  await page.waitText('With a real passkey');
  assert.equal(await page.eval(READ_PASSKEY), null);
  await page.click('Khoá');
  await page.waitFor(page.find('Mở khoá'));
  assert.equal(await page.has('Mở bằng passkey'), false);
});
