// The only place that calls WebAuthn (KM-007 NFR06). It hands back raw PRF bytes and a fixed error code,
// never the platform's own message: a DOMException may say more than the screens should repeat.
// Passkeys unlock this device only; nothing here talks to a server, and the challenge is never checked.
const PRF_LEN = 32;
const RP_NAME = 'KeyMesh';
// What the OS lists the passkey as. Nothing from the vault or the account (NFR03).
const USER_NAME = 'KeyMesh';

export class PasskeyError extends Error {
  constructor(code) {
    super(`Passkey: ${code}`);
    this.name = 'PasskeyError';
    // unsupported: no PRF, or the platform refuses here (an IP address as origin, an old browser)
    // cancelled: dismissed, failed to verify, timed out, or the credential is gone: the platform
    //            does not let these be told apart (spec Concern 2)
    // aborted: the app called it off (locked, or the password won)
    // failed: anything else
    this.code = code;
  }
}

const random = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));

export function isAvailable(g = globalThis) {
  return typeof g.PublicKeyCredential === 'function' && typeof g.navigator?.credentials?.create === 'function' && typeof g.navigator.credentials.get === 'function';
}

function classify(e) {
  if (e instanceof PasskeyError) return e;
  switch (e?.name) {
    case 'AbortError':
      return new PasskeyError('aborted');
    case 'NotAllowedError':
      return new PasskeyError('cancelled');
    case 'NotSupportedError':
    case 'SecurityError':
      return new PasskeyError('unsupported');
    default:
      return new PasskeyError('failed');
  }
}

// Exactly 32 bytes, or nothing: anything else is a platform that does not do PRF as docs/03 needs it.
function prfOutput(cred) {
  const first = cred?.getClientExtensionResults?.()?.prf?.results?.first;
  if (!first) return null;
  const bytes = ArrayBuffer.isView(first) ? new Uint8Array(first.buffer, first.byteOffset, first.byteLength) : new Uint8Array(first);
  return bytes.length === PRF_LEN ? new Uint8Array(bytes) : null;
}

// A new credential with its own random user id, so enabling on one device never replaces another
// device's passkey through a synced keychain (FR06). Returns { credentialId, prfEnabled, prf }: `prf` is
// the output for `salt` if the platform gave one at creation, else null.
export async function createCredential({ salt, signal, credentials = globalThis.navigator?.credentials }) {
  let cred;
  try {
    cred = await credentials.create({
      signal,
      publicKey: {
        rp: { name: RP_NAME },
        user: { id: random(32), name: USER_NAME, displayName: USER_NAME },
        challenge: random(32),
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' },
        extensions: { prf: { eval: { first: salt } } },
      },
    });
  } catch (e) {
    throw classify(e);
  }
  if (!cred) throw new PasskeyError('failed');
  const ext = cred.getClientExtensionResults?.() ?? {};
  return { credentialId: new Uint8Array(cred.rawId), prfEnabled: ext.prf?.enabled === true, prf: prfOutput(cred) };
}

// The PRF output of one verified use of exactly this credential (FR04, FR07), or null if there is none.
export async function getPrf({ credentialId, salt, signal, credentials = globalThis.navigator?.credentials }) {
  let cred;
  try {
    cred = await credentials.get({
      signal,
      publicKey: {
        challenge: random(32),
        allowCredentials: [{ type: 'public-key', id: credentialId, transports: ['internal'] }],
        userVerification: 'required',
        extensions: { prf: { eval: { first: salt } } },
      },
    });
  } catch (e) {
    throw classify(e);
  }
  if (!cred) throw new PasskeyError('failed');
  return prfOutput(cred);
}
