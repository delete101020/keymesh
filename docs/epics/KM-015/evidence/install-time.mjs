// KM-015 AC30: first visit until the Service Worker has the whole shell, on a fresh profile, with the network
// held to about 4G (9 Mbit/s down, 40 ms). Median of 3. Usage: node install-time.mjs [srcPublicDir]
import { startApp, swControls } from '../../../../testkit/e2e/driver.mjs';

const root = process.argv[2];
const runs = [];
for (let i = 0; i < 3; i++) {
  const app = await startApp(root ? { root } : {});
  const page = await app.newPage('about:blank');
  await page.send('Network.enable');
  await page.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (9e6 / 8), uploadThroughput: (3e6 / 8) });
  const t0 = Date.now();
  await page.goto(app.url);
  await swControls(page);
  await page.waitFor(`caches.keys().then((k) => k.length === 1)`);
  runs.push(Date.now() - t0);
  await app.stop();
}
runs.sort((a, b) => a - b);
console.log(`${root ?? 'this branch'}: install ms ${runs.join(', ')}, median ${runs[1]}`);
