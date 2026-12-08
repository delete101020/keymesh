// Drives the real app by what a user sees: controls are found by accessible name, clicks and keys are
// real input events. Every page counts CSP violations, console output, errors and network requests.
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launchChrome, newProfile, removeProfile } from './cdp.mjs';
import { startServer } from '../serve.mjs';

const SHOTS = process.env.KEYMESH_SHOTS;

// Runs in the page before any app code; a CDP-injected script is exempt from the page's CSP.
const WATCH = `window.__csp = [];
  document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));`;

const FIND = `(() => {
  const nameOf = (el) => {
    const aria = el.getAttribute('aria-label');
    if (aria) return aria.trim();
    if (el.labels && el.labels.length) return el.labels[0].innerText.trim();
    return (el.innerText || el.value || '').trim();
  };
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  window.__find = (name, { exact = true, hidden = false, selector = 'button,a,input,select,textarea,summary,[role=button]' } = {}) => {
    const scopes = [...document.querySelectorAll('dialog[open]')];
    const scope = scopes.length ? scopes[scopes.length - 1] : document;
    const all = [...scope.querySelectorAll(selector)];
    return all.find((el) => (hidden || visible(el)) && (exact ? nameOf(el) === name : nameOf(el).includes(name))) ?? null;
  };
  window.__names = () => [...document.querySelectorAll('button,a,input,select,textarea')].filter(visible).map(nameOf);
})();`;

// KM-007: every WebAuthn call the app makes, with what it asked for and the PRF output it got (base64),
// so a test can count prompts and search for the output afterwards. `hold` ('create', 'get' or true)
// keeps those answers back until release(), as a prompt left open; an answer held past an abort still
// arrives, the worst a platform could do. `fail` ('create' or 'get') makes that call end as a dismissed
// prompt does. `tamper` ('drop' or 'change') does that to the PRF output of the next get answers.
const WEBAUTHN = `(() => {
  const c = navigator.credentials;
  if (!c) return;
  const bytes = (x) => (ArrayBuffer.isView(x) ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength) : new Uint8Array(x));
  const b64 = (x) => btoa(String.fromCharCode(...bytes(x)));
  const w = (window.__webauthn = { create: [], get: [], prf: [], hold: null, fail: null, tamper: null, waiting: [], errors: [] });
  w.release = () => { const list = w.waiting; w.waiting = []; for (const go of list) go(); return list.length; };
  const answer = async (kind, cred) => {
    if (w.hold === true || w.hold === kind) await new Promise((go) => w.waiting.push(go));
    if (!cred) return cred;
    const ext = cred.getClientExtensionResults();
    const first = ext.prf?.results?.first;
    if (first) w.prf.push(b64(first));
    if (!w.tamper || kind !== 'get') return cred;
    const prf = { ...ext.prf };
    if (w.tamper === 'drop') delete prf.results;
    else prf.results = { first: crypto.getRandomValues(new Uint8Array(32)).buffer };
    return { rawId: cred.rawId, id: cred.id, type: cred.type, response: cred.response, getClientExtensionResults: () => ({ ...ext, prf }) };
  };
  const create = c.create.bind(c);
  const get = c.get.bind(c);
  c.create = async (o) => {
    const p = o.publicKey;
    w.create.push({ userId: b64(p.user.id), userName: p.user.name, attachment: p.authenticatorSelection?.authenticatorAttachment, uv: p.authenticatorSelection?.userVerification, rpId: p.rp.id ?? null });
    if (w.fail === 'create') throw new DOMException('The operation either timed out or was not allowed.', 'NotAllowedError');
    return answer('create', await create(o).catch((e) => { w.errors.push('create ' + e.name); throw e; }));
  };
  c.get = async (o) => {
    const p = o.publicKey;
    w.get.push({ allow: (p.allowCredentials ?? []).map((x) => b64(x.id)), uv: p.userVerification });
    if (w.fail === 'get') throw new DOMException('The operation either timed out or was not allowed.', 'NotAllowedError');
    return answer('get', await get(o).catch((e) => { w.errors.push('get ' + e.name); throw e; }));
  };
})();`;

export class Page {
  constructor(app, sessionId, targetId) {
    this.app = app;
    this.sessionId = sessionId;
    this.targetId = targetId;
    this.console = [];
    this.errors = [];
    this.requests = [];
    this.cspLog = [];
    this.downloads = [];
    this.responses = []; // { method, url, status } of every response, API ones included (KM-006)
    this.methods = new Map();
    this.interceptors = [];
  }

  send(method, params) {
    return this.app.conn.send(method, params, this.sessionId);
  }

  async init(url) {
    for (const d of ['Page', 'Runtime', 'Network', 'Log', 'DOM']) await this.send(`${d}.enable`);
    await this.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: WATCH + FIND + WEBAUTHN });
    if (url) await this.goto(url);
    return this;
  }

  handle(msg) {
    const p = msg.params;
    if (msg.method === 'Runtime.consoleAPICalled') this.console.push(p.args.map((a) => a.value ?? a.description ?? '').join(' '));
    if (msg.method === 'Runtime.exceptionThrown') this.errors.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text);
    if (msg.method === 'Network.requestWillBeSent') {
      this.requests.push(p.request.url);
      this.methods.set(p.requestId, p.request.method);
    }
    if (msg.method === 'Network.responseReceived') this.responses.push({ method: this.methods.get(p.requestId), url: p.response.url, status: p.response.status });
    if (msg.method === 'Network.loadingFailed') this.responses.push({ method: this.methods.get(p.requestId), url: null, status: 0, error: p.errorText });
    if (msg.method === 'Fetch.requestPaused') this.paused(p);
    if (msg.method === 'Log.entryAdded') {
      this.console.push(p.entry.text);
      if (/content security policy/i.test(p.entry.text)) this.cspLog.push(p.entry.text);
    }
  }

  // Requests to /api/ seen by the network layer, as "METHOD /path". Includes ones a test failed on purpose.
  apiCalls() {
    return this.requests.filter((u) => new URL(u).pathname.startsWith('/api/')).map((u) => new URL(u).pathname + new URL(u).search);
  }

  // The device losing the network: navigator.onLine turns false, fetch throws, offline/online fire.
  async setOffline(offline) {
    await this.send('Network.emulateNetworkConditions', { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  }

  // Every request matching `pattern` (a CDP urlPattern) at `stage` goes to `handler(request)` first. It
  // returns 'continue', 'fail' (the connection drops), { status, body, headers } to answer instead, or a
  // promise of one of those to hold the request. At stage 'Response' the server has already handled it.
  // Returns a function that removes the interceptor.
  async intercept(pattern, handler, { stage = 'Request' } = {}) {
    const entry = { pattern, stage, handler };
    this.interceptors.push(entry);
    await this.syncFetch();
    return async () => {
      this.interceptors = this.interceptors.filter((x) => x !== entry);
      await this.syncFetch();
    };
  }

  async syncFetch() {
    if (!this.interceptors.length) return this.send('Fetch.disable');
    return this.send('Fetch.enable', { patterns: this.interceptors.map((x) => ({ urlPattern: x.pattern, requestStage: x.stage })) });
  }

  async paused(p) {
    const stage = p.responseStatusCode === undefined && p.responseErrorReason === undefined ? 'Request' : 'Response';
    const glob = (pattern) => new RegExp('^' + pattern.split('*').map((part) => part.replace(/[.+?^$()|[\]\\{}]/g, '\\$&')).join('.*') + '$');
    const entry = this.interceptors.find((x) => x.stage === stage && glob(x.pattern).test(p.request.url));
    const request = { url: p.request.url, method: p.request.method, body: p.request.postData ?? null, status: p.responseStatusCode ?? null };
    let action = 'continue';
    try {
      if (entry) action = await entry.handler(request);
    } catch {
      action = 'fail';
    }
    const id = p.requestId;
    try {
      if (action === 'fail') await this.send('Fetch.failRequest', { requestId: id, errorReason: 'ConnectionReset' });
      else if (action && typeof action === 'object') {
        const headers = Object.entries({ 'Content-Type': 'application/json', ...(action.headers ?? {}) }).map(([name, value]) => ({ name, value: String(value) }));
        const body = Buffer.from(typeof action.body === 'string' ? action.body : JSON.stringify(action.body ?? {})).toString('base64');
        await this.send('Fetch.fulfillRequest', { requestId: id, responseCode: action.status, responseHeaders: headers, body });
      } else if (stage === 'Response') await this.send('Fetch.continueResponse', { requestId: id });
      else await this.send('Fetch.continueRequest', { requestId: id });
    } catch {
      // The page went away while the request was held.
    }
  }

  async addInit(source) {
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source });
  }

  async goto(url) {
    await this.send('Page.navigate', { url });
    await this.waitFor(`document.readyState === 'complete'`);
  }

  async reload() {
    await this.send('Page.reload');
    await new Promise((r) => setTimeout(r, 100));
    await this.waitFor(`document.readyState === 'complete'`);
  }

  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(`eval: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result.value;
  }

  async waitFor(expression, { timeout = 10000, what = expression } = {}) {
    const end = Date.now() + timeout;
    for (;;) {
      const v = await this.eval(`(() => { try { return (${expression}); } catch { return false; } })()`);
      if (v) return v;
      if (Date.now() > end) throw new Error(`Timed out waiting for: ${what}\nPage text: ${(await this.text()).slice(0, 800)}`);
      await new Promise((r) => setTimeout(r, 25));
    }
  }

  find(name, opts) {
    return `window.__find(${JSON.stringify(name)}, ${JSON.stringify(opts ?? {})})`;
  }

  has(name, opts) {
    return this.eval(`!!${this.find(name, opts)}`);
  }

  async center(name, opts) {
    await this.waitFor(this.find(name, opts), { what: `control "${name}"` });
    return this.eval(`(() => { const el = ${this.find(name, opts)}; el.scrollIntoView({ block: 'center', inline: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  }

  async click(name, opts) {
    const { x, y } = await this.center(name, opts);
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await new Promise((r) => setTimeout(r, 15));
  }

  async fill(name, value, opts) {
    await this.waitFor(this.find(name, opts), { what: `input "${name}"` });
    await this.eval(`(() => { const el = ${this.find(name, opts)}; el.focus(); el.select?.(); })()`);
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 });
    if (value) await this.send('Input.insertText', { text: value });
  }

  async select(name, value, opts) {
    await this.waitFor(this.find(name, opts), { what: `select "${name}"` });
    await this.eval(`(() => { const el = ${this.find(name, opts)}; el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  }

  value(name, opts) {
    return this.eval(`(() => { const el = ${this.find(name, opts)}; return el ? el.value : null; })()`);
  }

  text() {
    return this.eval(`document.documentElement.innerText`);
  }

  // Everything in the DOM, not just what is visible, including input values.
  domDump() {
    return this.eval(`(() => {
      const values = [...document.querySelectorAll('input,textarea,select')].map((el) => el.value).join('\\n');
      return document.documentElement.outerHTML + '\\n' + values;
    })()`);
  }

  async waitText(text, opts) {
    await this.waitFor(`document.documentElement.innerText.includes(${JSON.stringify(text)})`, { what: `text "${text}"`, ...opts });
  }

  async waitNoText(text, opts) {
    await this.waitFor(`!document.documentElement.innerText.includes(${JSON.stringify(text)})`, { what: `no text "${text}"`, ...opts });
  }

  async key(key, { code = key, vk = KEY_CODES[key] ?? 0, modifiers = 0, text } = {}) {
    const common = { key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers };
    await this.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...common, ...(text ? { text, unmodifiedText: text } : {}) });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...common });
    await new Promise((r) => setTimeout(r, 10));
  }

  focusedName() {
    return this.eval(`(() => { const el = document.activeElement; return el ? (el.getAttribute('aria-label') || (el.labels && el.labels[0] && el.labels[0].innerText) || el.innerText || el.tagName).trim() : ''; })()`);
  }

  // Tab until the named control has focus. Throws if it is not reachable by keyboard.
  async tabTo(name, { max = 60, shift = false } = {}) {
    for (let i = 0; i < max; i++) {
      const hit = await this.eval(`(() => { const el = document.activeElement; const t = ${this.find(name)}; return !!t && el === t; })()`);
      if (hit) return;
      await this.key('Tab', { modifiers: shift ? 8 : 0 });
    }
    throw new Error(`"${name}" not reachable by Tab; focus is on "${await this.focusedName()}"`);
  }

  async setFiles(selector, files) {
    const { root } = await this.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await this.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    if (!nodeId) throw new Error(`no node for ${selector}`);
    await this.send('DOM.setFileInputFiles', { nodeId, files });
  }

  async viewport(width, height = 800) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await new Promise((r) => setTimeout(r, 50));
  }

  // A phone as far as the app can tell: (hover: none) and (pointer: coarse). Takes effect for code that
  // runs after this, so reload if the app is already up.
  async phone(width = 360, height = 640) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
    await this.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await new Promise((r) => setTimeout(r, 50));
  }

  // What going to the background and back looks like to the page; CDP has no real one for a headless tab.
  async setBackground(hidden) {
    await this.eval(`(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => ${hidden ? "'hidden'" : "'visible'"} });
      document.dispatchEvent(new Event('visibilitychange'));
    })()`);
  }

  // --- KM-007: a virtual platform authenticator with PRF, as Chrome's WebAuthn domain gives it ----------

  async authenticator({ hasPrf = true, isUserVerified = true, automaticPresenceSimulation = true } = {}) {
    await this.send('WebAuthn.enable', { enableUI: false });
    const options = { protocol: 'ctap2', ctap2Version: 'ctap2_1', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified, automaticPresenceSimulation, hasPrf };
    const { authenticatorId } = await this.send('WebAuthn.addVirtualAuthenticator', { options });
    this.authenticatorId = authenticatorId;
    return authenticatorId;
  }

  async removeAuthenticator() {
    if (!this.authenticatorId) return;
    await this.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId: this.authenticatorId });
    this.authenticatorId = null;
  }

  async credentials() {
    return (await this.send('WebAuthn.getCredentials', { authenticatorId: this.authenticatorId })).credentials;
  }

  // Chrome's virtual authenticator keeps at most three discoverable credentials; tests drop unused ones.
  removeCredential(credentialId) {
    return this.send('WebAuthn.removeCredential', { authenticatorId: this.authenticatorId, credentialId });
  }

  clearCredentials() {
    return this.send('WebAuthn.clearCredentials', { authenticatorId: this.authenticatorId });
  }

  setUserVerified(isUserVerified) {
    return this.send('WebAuthn.setUserVerified', { authenticatorId: this.authenticatorId, isUserVerified });
  }

  webauthn() {
    return this.eval(`({ create: window.__webauthn.create, get: window.__webauthn.get, prf: window.__webauthn.prf, waiting: window.__webauthn.waiting.length, errors: window.__webauthn.errors })`);
  }

  async colorScheme(value) {
    await this.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] });
    await new Promise((r) => setTimeout(r, 50));
  }

  async shot(name) {
    if (!SHOTS) return;
    await mkdir(SHOTS, { recursive: true });
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
  }

  cspViolations() {
    return this.eval(`window.__csp`).then((list) => [...list, ...this.cspLog]);
  }
}

const KEY_CODES = { Tab: 9, Enter: 13, Escape: 27, ' ': 32, ArrowUp: 38, ArrowDown: 40, k: 75 };

// `url`: use a server that is already running (KM-006: wrangler with the API) instead of the static one.
// `host: 'localhost'`: WebAuthn refuses an IP address as origin, so passkey tests need this (KM-007).
export async function startApp({ args = [], root, url, host } = {}) {
  const server = url ? null : await startServer({ root });
  const profile = await newProfile();
  const base = url ?? server.url;
  const app = { server, profile, url: host ? base.replace('127.0.0.1', host) : base, pages: new Map(), cspSeen: [], args };

  async function connect() {
    const chrome = await launchChrome({ profile, args: app.args });
    app.chrome = chrome;
    app.conn = chrome.conn;
    app.conn.onEvent((msg) => app.pages.get(msg.sessionId)?.handle(msg));
    app.pages.clear();
  }
  await connect();

  app.newPage = async (url = app.url) => {
    const { targetId } = await app.conn.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await app.conn.send('Target.attachToTarget', { targetId, flatten: true });
    const page = new Page(app, sessionId, targetId);
    app.pages.set(sessionId, page);
    await page.init(url);
    return page;
  };
  app.closePage = async (page) => {
    app.cspSeen.push(...(await page.cspViolations().catch(() => [])));
    await app.conn.send('Target.closeTarget', { targetId: page.targetId });
    app.pages.delete(page.sessionId);
  };
  // Quit Chrome and start it again on the same profile, like closing the browser.
  app.restartChrome = async () => {
    for (const p of app.pages.values()) app.cspSeen.push(...(await p.cspViolations().catch(() => [])));
    await app.chrome.stop();
    await connect();
  };
  app.grantClipboard = (origin = new URL(app.url).origin) =>
    app.conn.send('Browser.grantPermissions', { origin, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
  app.downloadsTo = async () => {
    const dir = await mkdtemp(join(tmpdir(), 'keymesh-dl-'));
    await app.conn.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });
    return dir;
  };
  // All violations on every page opened so far; asserted at the end of every E2E file (AC45).
  app.allCsp = async () => {
    const live = [];
    for (const p of app.pages.values()) live.push(...(await p.cspViolations().catch(() => [])));
    return [...app.cspSeen, ...live];
  };
  // The network going away and coming back; the origin stays the same.
  app.serverDown = () => app.server.close();
  app.serverUp = async () => {
    app.server = await startServer({ root, port: Number(new URL(app.url).port) });
  };
  app.stop = async () => {
    await app.chrome.stop().catch(() => {});
    await app.server?.close();
    await removeProfile(profile);
  };
  return app;
}

// --- flows shared by the E2E files -------------------------------------------------------------

export const PASSWORD = 'correct horse battery staple';

// Resolves once the Service Worker has finished installing and controls this page.
export const swControls = (page) => page.waitFor(`navigator.serviceWorker.controller?.state === 'activated'`, { what: 'Service Worker in control', timeout: 15000 });

export async function setup(page, password = PASSWORD) {
  await page.fill('Master password', password);
  await page.fill('Nhập lại master password', password);
  await page.click('Tạo tài khoản');
  await page.waitFor(page.find('Khoá'), { what: 'main screen' });
}

export async function unlock(page, password = PASSWORD) {
  await page.fill('Master password', password);
  await page.click('Mở khoá');
  await page.waitFor(page.find('Khoá'), { what: 'main screen' });
}

export async function addProject(page, name, envs) {
  await page.click('Thêm project');
  await page.fill('Tên project', name);
  if (envs !== undefined) await page.fill('Các env', envs);
  await page.click('Tạo project');
  await page.waitFor(`!document.querySelector('dialog[open]')`, { what: 'dialog closed' });
}

// Reads the stored rows straight from IndexedDB, from inside the page.
export const READ_DB = `new Promise((resolve, reject) => {
  const open = indexedDB.open('keymesh');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db = open.result;
    const names = [...db.objectStoreNames];
    if (!names.length) { db.close(); return resolve({ account: null, rows: [] }); }
    const tx = db.transaction(names);
    const a = tx.objectStore('meta').get('account');
    const r = tx.objectStore('vaults').getAll();
    tx.oncomplete = () => { db.close(); resolve({ account: a.result ?? null, rows: r.result }); };
    tx.onerror = () => reject(tx.error);
  };
})`;

// Everything the app's origin keeps in the browser, as one string to search: every IndexedDB store with
// its keys, Cache Storage bodies, localStorage and sessionStorage (KM-006 NFR02, NFR04).
export const READ_STORES = `(async () => {
  const out = [];
  for (const { name } of await indexedDB.databases()) {
    const db = await new Promise((res, rej) => { const r = indexedDB.open(name); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    for (const store of db.objectStoreNames) {
      const tx = db.transaction(store);
      const os = tx.objectStore(store);
      const [keys, values] = await Promise.all([os.getAllKeys(), os.getAll()].map((req) => new Promise((res) => { req.onsuccess = () => res(req.result); })));
      out.push(JSON.stringify({ name, store, keys, values }));
    }
    db.close();
  }
  for (const key of await caches.keys()) {
    const cache = await caches.open(key);
    for (const req of await cache.keys()) out.push(req.url, await (await cache.match(req)).text());
  }
  for (const s of [localStorage, sessionStorage]) for (let i = 0; i < s.length; i++) out.push(s.key(i), s.getItem(s.key(i)));
  return out.join('\\n');
})()`;

// Grep every file under a directory for strings, in raw and in UTF-16 form. Returns the hits.
export async function grepDir(dir, needles) {
  const hits = [];
  async function walk(d) {
    for (const entry of await readdir(d, { withFileTypes: true })) {
      const p = join(d, entry.name);
      if (entry.isDirectory()) await walk(p);
      else if (entry.isFile()) {
        const info = await stat(p).catch(() => null);
        if (!info || info.size > 64 * 1024 * 1024) continue;
        const buf = await readFile(p).catch(() => null);
        if (!buf) continue;
        for (const n of needles) {
          if (buf.includes(Buffer.from(n, 'utf8')) || buf.includes(Buffer.from(n, 'utf16le'))) hits.push(`${n} in ${p}`);
        }
      }
    }
  }
  await walk(dir);
  return hits;
}

export const tempDir = () => mkdtemp(join(tmpdir(), 'keymesh-tmp-'));
export const removeDir = (d) => rm(d, { recursive: true, force: true });

// Creates an item through the form. values: { label: text }, envs: names as "Project / env".
export async function createItem(page, { type = 'Login', title, values = {}, envs = [] }) {
  await page.click('Thêm item');
  await page.click(type);
  await page.fill('Tiêu đề', title);
  for (const [label, v] of Object.entries(values)) await page.fill(`Giá trị ${label}`, v);
  for (const e of envs) await page.click(e);
  await page.click('Lưu');
  await page.waitFor(`document.querySelector('h2[data-fk=detail-title]')?.textContent === ${JSON.stringify(title)}`, { what: `item "${title}" saved` });
}

export const fieldOrderOnScreen = (page) => page.eval(`[...document.querySelectorAll('.field .lbl')].map((x) => x.textContent)`);
