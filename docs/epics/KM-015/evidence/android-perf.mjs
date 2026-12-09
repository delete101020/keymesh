// KM-015 NFR05 AC29: frame times on the Android emulator (Chrome tab, or the installed app with --installed).
// Serves src/public on 127.0.0.1:8787 (adb reverse), seeds 200 items through the app's own modules, then:
// scrolls the list (Input.synthesizeScrollGesture, compositor-driven) and goes home → list → detail → back 5 times,
// recording requestAnimationFrame intervals. Prints median and p95 per run and over all.
//   node docs/epics/KM-015/evidence/android-perf.mjs [--installed] [--variant=<css class on <html>>] [--still] [--port=N --root=<dir>]
// Test data only. Needs `adb` and an emulator with Chrome.
import { execFileSync } from 'node:child_process';
import { Connection } from '../../../../testkit/e2e/cdp.mjs';
import { Page, PASSWORD } from '../../../../testkit/e2e/driver.mjs';
import { startServer } from '../../../../testkit/serve.mjs';

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const PORT = Number(arg('port') ?? 8787);
const ROOT = arg('root'); // another checkout's src/public, e.g. master for the baseline
const URL_ = `http://127.0.0.1:${PORT}/`;
const installed = process.argv.includes('--installed');
const variant = arg('variant') ?? '';
const still = process.argv.includes('--still'); // the OS asking for reduced motion: a still scene
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = await startServer({ port: PORT, ...(ROOT ? { root: ROOT } : {}) }).catch(() => null); // already running is fine
adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`);
if (!installed) adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', URL_, 'com.android.chrome');
adb('forward', 'tcp:9222', 'localabstract:chrome_devtools_remote');
let ver = null;
for (let i = 0; i < 30 && !ver; i++) { ver = await fetch('http://127.0.0.1:9222/json/version').then((r) => r.json()).catch(() => null); if (!ver) await sleep(1000); }
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
const conn = new Connection(ws);
const app = { conn, pages: new Map(), cspSeen: [], url: URL_ };
conn.onEvent((m) => app.pages.get(m.sessionId)?.handle(m));

// The visible page of the app: a tab of Chrome, or the installed app's window.
async function attach() {
  const { targetInfos } = await conn.send('Target.getTargets');
  for (const t of targetInfos.filter((x) => x.type === 'page' && x.url.startsWith(URL_))) {
    const { sessionId } = await conn.send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
    const r = await conn.send('Runtime.evaluate', { expression: 'document.visibilityState', returnByValue: true }, sessionId);
    if (r.result.value === 'visible') {
      const p = new Page(app, sessionId, t.targetId);
      app.pages.set(sessionId, p);
      for (const d of ['Page', 'Runtime']) await p.send(`${d}.enable`);
      return p;
    }
  }
  return null;
}

let page = null;
for (let i = 0; i < 40 && !page; i++) { await sleep(500); page = await attach(); }
if (!page) throw new Error('no visible page of the app on the emulator');
await page.waitFor(`document.readyState === 'complete'`, { timeout: 30000 });

const info = await page.eval(`JSON.stringify({ ua: navigator.userAgent, standalone: matchMedia('(display-mode: standalone)').matches, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, blur: CSS.supports('backdrop-filter', 'blur(1px)') })`);
console.log('device', info);
if (variant) await page.eval(`document.documentElement.classList.add(${JSON.stringify(variant)})`);

// A fresh account with 200 items, through the app's own modules (as test/e2e/perf.e2e.js does).
const clickText = (t) => page.eval(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === ${JSON.stringify(t)}); b.click(); return true; })()`);
const fillLabel = (label, v) => page.eval(`(() => { const el = [...document.querySelectorAll('input')].find((x) => x.getAttribute('aria-label') === ${JSON.stringify(label)} || x.labels?.[0]?.innerText.trim() === ${JSON.stringify(label)}); el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
// On a slow emulator the first screen can be drawn again after it was filled in, so try a few times.
for (let tries = 0; ; tries++) {
  if (await page.eval(`!!document.querySelector('[data-fk=lock]')`)) break;
  if (tries === 3) throw new Error('could not reach the main screen');
  if (await page.eval(`document.body.innerText.includes('Tạo tài khoản')`)) {
    await fillLabel('Master password', PASSWORD);
    await fillLabel('Nhập lại master password', PASSWORD);
    await clickText('Tạo tài khoản');
  } else if (await page.eval(`document.body.innerText.includes('Mở khoá')`)) {
    await fillLabel('Master password', PASSWORD);
    await clickText('Mở khoá');
  }
  await page.waitFor(`!!document.querySelector('[data-fk=lock]')`, { timeout: 20000, what: 'main screen' }).catch(() => {});
}
await page.eval(`(async () => {
  const c = await import('/js/core/crypto.js');
  const m = await import('/js/core/model.js');
  const s = await import('/js/store.js');
  const store = await s.openStore();
  const account = await store.readAccount();
  const rows = await store.readVaultRows();
  const opened = await c.unlockWithPassword(${JSON.stringify(PASSWORD)}, account.kdf, account.wrappedAccountKey, rows.map(s.toRecord));
  const { vault, vaultKey, vaultId } = opened.vaults[0];
  vault.items = []; vault.projects = []; vault.envs = [];
  const ctx = { now: Date.now(), deviceId: account.deviceId };
  const names = ['Payment GW', 'CRM', 'Data'];
  const envs = names.flatMap((n) => { const p = m.addProject(vault, { name: n }, ctx); return ['dev', 'uat', 'prod'].map((e) => m.addEnv(vault, p.id, { name: e }, ctx)); });
  for (let i = 0; i < 200; i++) m.createItem(vault, 'login', { title: 'Item ' + i + ' Stripe key', notes: 'ghi chú ' + i, scopes: [envs[i % envs.length].id] }, ctx);
  await store.writeVaultCurrent(vaultId, await c.encryptVault(vault, vaultKey), ctx.now);
  store.close();
})()`);
await page.send('Page.reload');
await sleep(3000);
await page.waitFor(`document.readyState === 'complete' && document.body.innerText.includes('Mở khoá')`, { timeout: 30000 });
if (variant) await page.eval(`document.documentElement.classList.add(${JSON.stringify(variant)})`);
if (still) await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await fillLabel('Master password', PASSWORD);
await clickText('Mở khoá');
await page.waitFor(`!!document.querySelector('[data-fk=lock]')`, { timeout: 60000, what: 'main screen' });
await sleep(2000);

const START = `window.__f = []; window.__on = true; (function tick(t) { window.__f.push(t); if (window.__on) requestAnimationFrame(tick); })(performance.now()); true`;
const STOP = `(() => { window.__on = false; const f = window.__f; const d = []; for (let i = 1; i < f.length; i++) d.push(f[i] - f[i - 1]); return d; })()`;
const stats = (d) => { const s = [...d].sort((a, b) => a - b); const share = (ms) => +(100 * s.filter((x) => x > ms).length / s.length).toFixed(1); return { frames: s.length, median: +s[Math.floor(s.length / 2)].toFixed(1), p90: +s[Math.floor(s.length * 0.9)].toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), max: +s.at(-1).toFixed(1), over17pct: share(17.5), over34pct: share(34) }; };
const all = { scroll: [], nav: [] };

const pane = () => page.eval(`document.querySelector('.cols')?.dataset.pane ?? ''`);
const toList = () => page.eval(`(() => { document.querySelector('.side [aria-label^="Tất cả"]')?.click(); return true; })()`);
const toDetail = () => page.eval(`(() => { document.querySelector('.list .row')?.click(); return true; })()`);
const back = () => page.eval(`(() => { const b = document.querySelector('[data-fk=back]'); if (b && getComputedStyle(b).display !== 'none') b.click(); return true; })()`);

for (let run = 1; run <= 5; run++) {
  // Scroll the list of 200 items down and up.
  while ((await pane()) !== 'list') { if ((await pane()) === 'nav') await toList(); else await back(); await sleep(400); }
  const box = await page.eval(`(() => { const r = document.querySelector('.list').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await page.eval(START);
  await page.send('Input.synthesizeScrollGesture', { x: Math.round(box.x), y: Math.round(box.y), yDistance: -3000, speed: 1500, gestureSourceType: 'touch' });
  await page.send('Input.synthesizeScrollGesture', { x: Math.round(box.x), y: Math.round(box.y), yDistance: 3000, speed: 1500, gestureSourceType: 'touch' });
  const s = await page.eval(STOP);
  all.scroll.push(...s);
  // home → list → detail → back → back
  await back(); await sleep(300);
  await page.eval(START);
  await toList(); await sleep(500);
  await toDetail(); await sleep(500);
  await back(); await sleep(500);
  await back(); await sleep(500);
  const n = await page.eval(STOP);
  all.nav.push(...n);
  console.log(`run ${run}: scroll ${JSON.stringify(stats(s))} nav ${JSON.stringify(stats(n))}`);
}
console.log(`ALL scroll ${JSON.stringify(stats(all.scroll))}`);
console.log(`ALL nav ${JSON.stringify(stats(all.nav))}`);
console.log(`ALL both ${JSON.stringify(stats([...all.scroll, ...all.nav]))}`);
ws.close();
await server?.close();
