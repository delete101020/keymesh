// KM-015 AC01: screenshots of the screens in both modes, desktop 1280×800 and phone 360×640, for the visual
// check against docs/epics/KM-015/design/. Not a test: it drives the real app and writes PNGs.
//   node docs/epics/KM-015/evidence/shots.mjs [outDir]
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { startApp, setup, addProject, createItem, PASSWORD } from '../../../../testkit/e2e/driver.mjs';

const out = resolve(process.argv[2] ?? 'docs/epics/KM-015/evidence/shots');
await mkdir(out, { recursive: true });

const app = await startApp();
const page = await app.newPage();
const shot = async (name) => {
  const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(out, `${name}.png`), Buffer.from(data, 'base64'));
};
const modes = ['dark', 'light'];
const each = async (name, fn) => {
  for (const m of modes) {
    await page.colorScheme(m);
    if (fn) await fn(m);
    await new Promise((r) => setTimeout(r, 150));
    await shot(`${name}-${m}`);
  }
};

try {
  await page.viewport(1280, 800);
  await page.waitText('Tạo tài khoản');
  await each('1280-setup');
  await setup(page);
  await addProject(page, 'Payment GW', 'dev, uat, staging, prod');
  await addProject(page, 'CRM', 'dev, uat, prod');
  await createItem(page, { title: 'Partner X portal', values: { Username: 'acme_uat', Password: 'N7#qv!2LmXp9', URL: 'https://portal.partnerx.example/login' }, envs: ['Payment GW / uat', 'Payment GW / staging'] });
  await createItem(page, { title: 'Postgres prod (read-only)', values: { Username: 'ro_report', Password: 'Zt8$wq-prod-2026' }, envs: ['Payment GW / prod'] });
  await createItem(page, { title: 'Jenkins deploy token', values: { Username: 'ci', Password: '11a7c0de5f9b2e4d8c6a' }, envs: ['CRM / dev', 'CRM / prod'] });
  await each('1280-main');
  await page.click('Sửa');
  await each('1280-edit');
  await page.click('Huỷ');
  await page.click('Cài đặt');
  await each('1280-settings');
  await page.key('Escape');
  await page.click('Quản lý project Payment GW');
  await each('1280-project');
  await page.key('Escape');
  await page.click('Thêm item');
  await each('1280-pick');
  await page.click('Huỷ');
  await page.click('Khoá');
  await page.waitText('Mở khoá');
  await each('1280-unlock');
  await page.fill('Master password', PASSWORD);
  await page.click('Mở khoá');
  await page.waitFor(page.find('Khoá'));

  await page.phone(360, 640);
  await page.reload();
  await page.fill('Master password', PASSWORD);
  await page.click('Mở khoá');
  await page.waitFor(page.find('Khoá'));
  await each('360-home');
  await page.click('Tất cả', { exact: false });
  await each('360-list');
  await page.click('Partner X portal', { exact: false });
  await each('360-detail');
} finally {
  await app.stop();
}
console.log(`shots in ${out}`);
