// A stand-in for navigator.credentials with the PRF extension, for unit tests on Node and in the browser
// runner. PRF output is HMAC-SHA256(credential secret, salt), so the same credential and salt always give
// the same 32 bytes, as on a real authenticator. Knobs let a test break each step on its own.
const random = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));
const key = (id) => Array.from(new Uint8Array(id), (b) => b.toString(16).padStart(2, '0')).join('');

async function hmac(secret, salt) {
  const k = await globalThis.crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await globalThis.crypto.subtle.sign('HMAC', k, salt));
}

const domError = (name, message = `${name} raw platform text`) => Object.assign(new Error(message), { name });

export function fakeCredentials() {
  const creds = new Map();
  const f = {
    calls: { create: [], get: [] },
    prfEnabled: true, // what create reports in prf.enabled
    outputAtCreate: true, // whether create also returns the output for its salt
    outputAtGet: true,
    outLength: 32,
    tamperGet: false, // get returns a different output than create did
    rejectCreate: null, // a DOMException name, e.g. 'NotAllowedError'
    rejectGet: null,
    onCreate: null, // async hook run before create answers (a test locks the app here)
    onGet: null,
    get count() {
      return creds.size;
    },
    remove(id) {
      creds.delete(key(id));
    },
    clear() {
      creds.clear();
    },
    async output(id, salt) {
      return hmac(creds.get(key(id)).secret, salt);
    },
    async create({ publicKey, signal }) {
      f.calls.create.push(publicKey);
      if (f.onCreate) await f.onCreate();
      if (signal?.aborted) throw domError('AbortError');
      if (f.rejectCreate) throw domError(f.rejectCreate);
      const id = random(16);
      creds.set(key(id), { secret: random(32), userId: key(publicKey.user.id) });
      const out = (await hmac(creds.get(key(id)).secret, publicKey.extensions.prf.eval.first)).slice(0, f.outLength);
      const prf = { enabled: f.prfEnabled };
      if (f.prfEnabled && f.outputAtCreate) prf.results = { first: out.buffer };
      return { rawId: id.buffer, getClientExtensionResults: () => ({ prf }) };
    },
    async get({ publicKey, signal }) {
      f.calls.get.push(publicKey);
      if (f.onGet) await f.onGet();
      if (signal?.aborted) throw domError('AbortError');
      if (f.rejectGet) throw domError(f.rejectGet);
      const [allowed] = publicKey.allowCredentials;
      const cred = creds.get(key(allowed.id));
      if (!cred) throw domError('NotAllowedError');
      let out = (await hmac(cred.secret, publicKey.extensions.prf.eval.first)).slice(0, f.outLength);
      if (f.tamperGet) out = random(f.outLength);
      const prf = f.outputAtGet && f.prfEnabled ? { results: { first: out.buffer } } : {};
      return { rawId: allowed.id, getClientExtensionResults: () => ({ prf }) };
    },
  };
  return f;
}
