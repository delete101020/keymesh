// Measures what the platform does with WebAuthn PRF (KM-007 plan step 2, Concern 1 and 10). Test data only:
// PRF outputs are logged as a short SHA-256 prefix, never in full. The log is kept in localStorage and
// posted to the probe server, so a run that went offline in between is not lost.
const $ = (id) => document.getElementById(id);
const KEY = 'probe';
const state = JSON.parse(localStorage.getItem(KEY) ?? '{}');
const lines = JSON.parse(localStorage.getItem(KEY + '.log') ?? '[]');
let pending = null;

const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const save = () => {
  localStorage.setItem(KEY, JSON.stringify(state));
  localStorage.setItem(KEY + '.log', JSON.stringify(lines));
};
const t0 = performance.now();
function log(event, data = {}) {
  const line = { at: new Date().toISOString(), ms: Math.round(performance.now() - t0), event, vis: document.visibilityState, ...data };
  lines.push(line);
  save();
  $('log').textContent = lines.map((l) => JSON.stringify(l)).join('\n');
  flush();
}
async function flush() {
  try {
    const r = await fetch('log', { method: 'POST', body: JSON.stringify(lines), headers: { 'content-type': 'application/json' } });
    if (r.ok) log.sent = lines.length;
  } catch {}
}
const short = async (buf) => {
  if (!buf) return null;
  const u8 = new Uint8Array(buf);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', u8));
  return { len: u8.length, sha: Array.from(h.slice(0, 6), (x) => x.toString(16).padStart(2, '0')).join('') };
};
const err = (e) => ({ name: e?.name, message: String(e?.message ?? e).slice(0, 160) });

async function create() {
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const user = crypto.getRandomValues(new Uint8Array(32));
  log('create.start');
  try {
    const cred = await navigator.credentials.create({
      publicKey: {
        rp: { name: 'KeyMesh probe' },
        user: { id: user, name: 'probe', displayName: 'KeyMesh probe' },
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' },
        extensions: { prf: { eval: { first: salt } } },
      },
    });
    const ext = cred.getClientExtensionResults();
    state.id = b64(new Uint8Array(cred.rawId));
    state.salt = b64(salt);
    state.createOut = await short(ext.prf?.results?.first);
    save();
    log('create.ok', { enabled: ext.prf?.enabled ?? null, out: state.createOut, transports: cred.response.getTransports?.() ?? null, attachment: cred.authenticatorAttachment ?? null });
  } catch (e) {
    log('create.err', err(e));
  }
}

async function get(tag = 'get') {
  if (!state.id) return log(tag + '.skip', { why: 'no credential' });
  pending = new AbortController();
  log(tag + '.start');
  try {
    const a = await navigator.credentials.get({
      signal: pending.signal,
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: 'public-key', id: unb64(state.id), transports: ['internal'] }],
        userVerification: 'required',
        extensions: { prf: { eval: { first: unb64(state.salt) } } },
      },
    });
    const out = await short(a.getClientExtensionResults().prf?.results?.first);
    const same = state.createOut && out ? state.createOut.sha === out.sha : null;
    const sameAsLastGet = state.lastGet && out ? state.lastGet.sha === out.sha : null;
    state.lastGet = out;
    save();
    log(tag + '.ok', { out, sameAsCreate: same, sameAsLastGet });
  } catch (e) {
    log(tag + '.err', err(e));
  } finally {
    pending = null;
  }
}

$('origin').textContent = location.origin;
$('create').addEventListener('click', create);
$('get').addEventListener('click', () => get());
$('get2').addEventListener('click', () => { get('get.a'); get('get.b'); });
$('abort').addEventListener('click', () => { pending?.abort(); log('abort'); });
$('flush').addEventListener('click', flush);
$('reset').addEventListener('click', () => { localStorage.clear(); location.reload(); });
document.addEventListener('visibilitychange', () => log('visibility'));
addEventListener('pagehide', () => log('pagehide'));
addEventListener('pageshow', (e) => log('pageshow', { persisted: e.persisted }));
addEventListener('focus', () => log('focus'));
addEventListener('blur', () => log('blur'));
addEventListener('online', () => log('online'));
addEventListener('offline', () => log('offline'));
log('load', {
  ua: navigator.userAgent,
  webauthn: typeof PublicKeyCredential,
  standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  uvpa: await PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable?.().catch((e) => err(e)),
  caps: await PublicKeyCredential?.getClientCapabilities?.().catch((e) => err(e)) ?? null,
});
