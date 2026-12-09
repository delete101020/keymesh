// KM-015 FR15–FR17: the Môi trường filters, and search that narrows within whatever filter is chosen.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, setup, addProject, createItem } from '../../testkit/e2e/driver.mjs';

let app;
let page;
before(async () => {
  app = await startApp();
  page = await app.newPage();
  await page.waitText('Tạo tài khoản');
  await setup(page);
  await app.grantClipboard();
  // AC17: A has prod, uat; B has "PROD ", dev; a third project with prod is deleted.
  await addProject(page, 'Alpha', 'prod, uat');
  await addProject(page, 'Beta', 'PROD , dev');
  await addProject(page, 'Gone', 'prod');
  await createItem(page, { title: 'Mật khẩu VPN', values: { Username: 'đà nẵng', Password: 'zebra' }, envs: ['Alpha / prod', 'Beta / PROD'] });
  await createItem(page, { title: 'Mật khẩu dev', values: { Username: 'dev-user' }, envs: ['Beta / dev'] });
  await createItem(page, { title: 'Mật khẩu gone', values: { Username: 'gone-user' }, envs: ['Gone / prod'] });
  await createItem(page, { title: 'Mật khẩu trống', values: { Username: 'none' } });
  await page.click('Quản lý project Gone');
  await page.click('Xoá project');
  await page.click('Xoá project');
  await page.waitFor(`!document.querySelector('dialog[open]')`);
});
after(async () => {
  const csp = await app.allCsp();
  await app.stop();
  assert.deepEqual(csp, [], 'AC31 no CSP violation in this file');
});

// The Môi trường entries in the left column, with their counts.
const envNames = () => page.eval(`[...document.querySelectorAll('.side .nav-item.envname')].filter((b) => b.offsetParent).map((b) => [b.querySelector('.name').textContent, b.querySelector('.count').textContent])`);
const listed = () => page.eval(`[...document.querySelectorAll('.list .row .ttl')].map((t) => t.textContent)`);
const headingText = () => page.eval(`document.querySelector('.list-head h2').textContent`);
const marked = () => page.eval(`[...document.querySelectorAll('.side .nav-item[aria-current=true]')].map((b) => b.querySelector('.name').textContent)`);
const search = (q) => page.fill('Tìm kiếm', q);

test('KM-015 AC17 FR15 Môi trường: prod, uat, dev in that order; prod once; the item shows once', async () => {
  await page.viewport(1280);
  assert.deepEqual(await envNames(), [['prod', '1'], ['uat', '0'], ['dev', '1']]);
  await page.click('Môi trường prod, 1 item');
  assert.deepEqual(await listed(), ['Mật khẩu VPN']);
  assert.equal(await headingText(), 'prod');
  assert.deepEqual(await marked(), ['prod']);
  await page.shot('filter-envname-1280');
});

test('KM-015 AC18 FR15 copy from the prod filter still warns about prod', async () => {
  await page.click('Mật khẩu VPN');
  await page.click('Copy Username');
  await page.waitText('env prod');
});

test('KM-015 AC19 FR16 search narrows within each filter; the filter stays marked; the heading names both', async () => {
  const cases = [
    // The item of the deleted project has no live env left, so it is unassigned.
    ['Chưa gán, 2 item', 'Chưa gán', ['Mật khẩu gone', 'Mật khẩu trống']],
    ['Alpha, 1 item', 'Alpha', ['Mật khẩu VPN']],
    ['dev, 1 item', 'Beta › dev', ['Mật khẩu dev']],
    ['Môi trường prod, 1 item', 'prod', ['Mật khẩu VPN']],
  ];
  for (const [button, name, want] of cases) {
    await search('');
    await page.click(button);
    await search('mat khau');
    await page.waitFor(`document.querySelector('.list-head h2').textContent.startsWith('Kết quả')`);
    assert.deepEqual(await listed(), want, button);
    assert.equal(await headingText(), `Kết quả cho “mat khau” trong ${name}`, button);
    assert.equal((await marked()).length, 1, `${button} still marked`);
  }
  // Sắp hết hạn: nothing expires here, so nothing matches inside it.
  await search('');
  await page.click('Sắp hết hạn, 0 item');
  await search('mat khau');
  assert.deepEqual(await listed(), []);
  assert.deepEqual(await marked(), ['Sắp hết hạn']);
  // Changing the filter keeps the words.
  await page.click('Tất cả, 4 item');
  assert.equal(await page.value('Tìm kiếm'), 'mat khau');
  assert.deepEqual(await listed(), ['Mật khẩu dev', 'Mật khẩu gone', 'Mật khẩu trống', 'Mật khẩu VPN']);
  assert.equal(await headingText(), 'Kết quả cho “mat khau”');
  // Clearing the words gives the full list of the filter.
  await page.click('Beta, 2 item');
  await search('');
  assert.equal(await headingText(), 'Beta');
  assert.deepEqual(await listed(), ['Mật khẩu dev', 'Mật khẩu VPN']);
});

test('KM-015 AC20 FR16 inside a filter, accents and case are folded; secrets are not searched', async () => {
  await page.click('Môi trường prod, 1 item');
  await search('da nang');
  assert.deepEqual(await listed(), ['Mật khẩu VPN']);
  await search('zebra');
  assert.deepEqual(await listed(), []);
  await search('');
});

test('KM-015 AC21 FR17 nothing found in Alpha: the message names the words and Alpha; one button searches the whole vault', async () => {
  await page.click('Alpha, 1 item');
  await search('dev-user');
  await page.waitText('Không có item nào khớp “dev-user” trong Alpha.');
  await page.shot('filter-empty-1280');
  await page.click('Tìm trên cả vault');
  assert.deepEqual(await marked(), ['Tất cả']);
  assert.equal(await page.value('Tìm kiếm'), 'dev-user');
  assert.deepEqual(await listed(), ['Mật khẩu dev']);
  await search('');
});

test('KM-015 AC17 AC19 FR15 FR16 phone: Môi trường on the home screen; env tabs stay while searching; home search covers the vault', async () => {
  await page.phone();
  await page.click('Quay lại').catch(() => {});
  await page.waitFor(`document.querySelector('.cols').dataset.pane === 'nav'`);
  assert.deepEqual(await envNames(), [['prod', '1'], ['uat', '0'], ['dev', '1']]);
  await page.shot('home-envname-360');
  await page.click('Beta, 2 item');
  await search('mat khau');
  assert.ok(await page.eval(`!!document.querySelector('.env-tabs')?.offsetParent`), 'env tabs shown while searching');
  assert.deepEqual(await listed(), ['Mật khẩu dev', 'Mật khẩu VPN']);
  await search('');
  await page.click('Quay lại');
  await page.waitFor(`document.querySelector('.cols').dataset.pane === 'nav'`);
  await search('mat khau');
  await page.waitFor(`document.querySelector('.cols').dataset.pane === 'list'`);
  assert.equal(await headingText(), 'Kết quả cho “mat khau”');
  assert.deepEqual(await listed(), ['Mật khẩu dev', 'Mật khẩu gone', 'Mật khẩu trống', 'Mật khẩu VPN']);
  await search('');
  await page.viewport(1280);
});
