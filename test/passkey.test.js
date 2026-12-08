import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, LockedError, readPasskeyRecord } from '../src/public/js/session.js';
import { createCredential, getPrf, isAvailable, PasskeyError } from '../src/public/js/passkey.js';
import { deriveFromPassword, newKdf, unwrapAccountKey, wrapAccountKey, deriveFromPrf } from '../src/public/js/core/crypto.js';
import { fromBase64 } from '../src/public/js/core/bytes.js';
import { createItem } from '../src/public/js/core/model.js';
import { b64Len, hasCode } from '../testkit/helpers.js';
import { memoryStore } from '../testkit/memory-store.mjs';
import { fakeCredentials } from '../testkit/fake-webauthn.js';

const PW = 'passkey test password ệ';

async function ready() {
  const store = memoryStore();
  const session = createSession({ store });
  await session.createAccount(PW);
  await session.mutate((v, ctx) => createItem(v, 'note', { title: 'kept' }, ctx));
  const fake = fakeCredentials();
  const webauthn = {
    createCredential: (o) => createCredential({ ...o, credentials: fake }),
    getPrf: (o) => getPrf({ ...o, credentials: fake }),
  };
  return { store, session, fake, webauthn };
}

// What app.js does on the lock screen: read the record, one device check, then open.
async function unlockByPasskey(store, fake) {
  const again = createSession({ store });
  const record = await again.passkeyRecord();
  const prf = await getPrf({ credentialId: record.credentialId, salt: record.prfSalt, credentials: fake });
  await again.unlockWithPrf(record, prf);
  return { again, prf };
}

const isPasskey = (code) => (e) => e instanceof PasskeyError && e.code === code;

test('KM-007 AC03 AC05 FR03 FR05 FR08 enabling writes { credentialId, prfSalt 32B, wrappedAccountKey 48B } and that opens the same vault', async () => {
  const { store, session, fake, webauthn } = await ready();
  assert.equal(await session.passkeyRecord(), null);
  await session.enablePasskey(PW, webauthn);
  const raw = await store.readPasskey();
  assert.deepEqual(Object.keys(raw).sort(), ['credentialId', 'prfSalt', 'wrappedAccountKey']);
  assert.equal(b64Len(raw.prfSalt), 32);
  assert.equal(b64Len(raw.wrappedAccountKey.ct), 48);
  assert.equal(b64Len(raw.wrappedAccountKey.iv), 12);
  assert.equal(fake.calls.create.length, 1);
  assert.equal(fake.calls.get.length, 1);
  session.lock();
  const { again } = await unlockByPasskey(store, fake);
  assert.equal(again.vault.items[0].title, 'kept');
});

test('KM-007 AC06 FR05 FR06 each enabling: a new credential, a new random salt, a new user id', async () => {
  const { store, session, fake, webauthn } = await ready();
  await session.enablePasskey(PW, webauthn);
  const first = await store.readPasskey();
  await session.disablePasskey();
  await session.enablePasskey(PW, webauthn);
  const second = await store.readPasskey();
  assert.notEqual(first.credentialId, second.credentialId);
  assert.notEqual(first.prfSalt, second.prfSalt);
  const [a, b] = fake.calls.create.map((c) => Array.from(c.user.id).join());
  assert.notEqual(a, b);
  assert.equal(fake.calls.create[0].user.id.length, 32);
  // NFR03: what the OS lists carries nothing of the account.
  assert.equal(fake.calls.create[0].user.name, 'KeyMesh');
  assert.equal(fake.calls.create[0].user.displayName, 'KeyMesh');
});

test('KM-007 AC07 FR06 FR17 a second enabling on the same authenticator leaves the first record working', async () => {
  const { store, session, fake, webauthn } = await ready();
  await session.enablePasskey(PW, webauthn);
  const deviceA = await store.readPasskey();
  await session.enablePasskey(PW, webauthn);
  assert.equal(fake.count, 2);
  store.setPasskey(deviceA);
  session.lock();
  const { again } = await unlockByPasskey(store, fake);
  assert.equal(again.vault.items[0].title, 'kept');
});

test('KM-007 AC04 FR02 a wrong password stops before any device check', async () => {
  const { store, session, fake, webauthn } = await ready();
  await assert.rejects(session.enablePasskey('wrong', webauthn), hasCode('decrypt-failed'));
  assert.equal(fake.calls.create.length, 0);
  assert.equal(await store.readPasskey(), null);
});

test('KM-007 AC08 FR04 FR07 create asks for a platform passkey with verification; get names only this credential', async () => {
  const { session, fake, webauthn } = await ready();
  await session.enablePasskey(PW, webauthn);
  const c = fake.calls.create[0];
  assert.equal(c.authenticatorSelection.authenticatorAttachment, 'platform');
  assert.equal(c.authenticatorSelection.userVerification, 'required');
  assert.equal(c.extensions.prf.eval.first.length, 32);
  assert.equal(c.rp.id, undefined); // the browser takes the current host (plan §1, Concern 9)
  const g = fake.calls.get[0];
  assert.equal(g.allowCredentials.length, 1);
  assert.equal(g.userVerification, 'required');
  assert.deepEqual(g.allowCredentials[0].transports, ['internal']);
});

test('KM-007 AC10 AC11 FR03 FR09 no PRF, no output at the check, or a different output: unsupported, nothing written', async () => {
  for (const knob of [{ prfEnabled: false }, { outputAtGet: false }, { tamperGet: true }, { outLength: 16 }, { outLength: 16, outputAtCreate: false }]) {
    const { store, session, fake, webauthn } = await ready();
    Object.assign(fake, knob);
    await assert.rejects(session.enablePasskey(PW, webauthn), isPasskey('unsupported'), JSON.stringify(knob));
    assert.equal(await store.readPasskey(), null, JSON.stringify(knob));
    assert.ok(fake.calls.get.length <= 1);
  }
});

test('KM-007 AC11 Concern 5: without an output at creation the one check is the only use, still at most two prompts', async () => {
  const { store, session, fake, webauthn } = await ready();
  fake.outputAtCreate = false;
  await session.enablePasskey(PW, webauthn);
  assert.equal(fake.calls.create.length + fake.calls.get.length, 2);
  session.lock();
  const { again } = await unlockByPasskey(store, fake);
  assert.equal(again.unlocked, true);
});

test('KM-007 AC12 FR10 cancel at the first or the second prompt, or a failed write: nothing stored, and it can be tried again', async () => {
  const cases = [
    (f) => (f.rejectCreate = 'NotAllowedError'),
    (f) => (f.rejectGet = 'NotAllowedError'),
    (f, store) => store.failOn.add('writePasskey'),
  ];
  for (const breakIt of cases) {
    const { store, session, fake, webauthn } = await ready();
    breakIt(fake, store);
    await assert.rejects(session.enablePasskey(PW, webauthn));
    assert.equal(await store.readPasskey(), null);
    fake.rejectCreate = null;
    fake.rejectGet = null;
    store.failOn.clear();
    await session.enablePasskey(PW, webauthn);
    assert.notEqual(await store.readPasskey(), null);
  }
});

test('KM-007 AC13 FR21 locked while a prompt is open: the late answer writes nothing', async () => {
  for (const hook of ['onCreate', 'onGet']) {
    const { store, session, fake, webauthn } = await ready();
    fake[hook] = async () => session.lock();
    await assert.rejects(session.enablePasskey(PW, webauthn), (e) => e instanceof LockedError, hook);
    assert.equal(await store.readPasskey(), null);
    assert.equal(session.unlocked, false);
  }
  const { session, webauthn } = await ready();
  session.lock();
  await assert.rejects(session.enablePasskey(PW, webauthn), (e) => e instanceof LockedError);
});

test('KM-007 AC17 AC19 FR14 a wrong output, a tampered wrap, or a wrap of another account key: unusable, nothing changes', async () => {
  const { store, session, fake, webauthn } = await ready();
  await session.enablePasskey(PW, webauthn);
  session.lock();
  const before = JSON.stringify([store.account, store.rows, await store.readPasskey()]);
  const s = createSession({ store });
  const record = await s.passkeyRecord();
  await assert.rejects(s.unlockWithPrf(record, globalThis.crypto.getRandomValues(new Uint8Array(32))), isPasskey('unusable'));

  // ct with one byte flipped, same length.
  const raw = await store.readPasskey();
  const ct = fromBase64(raw.wrappedAccountKey.ct);
  ct[3] ^= 1;
  const tampered = readPasskeyRecord({ ...raw, wrappedAccountKey: { ...raw.wrappedAccountKey, ct: btoa(String.fromCharCode(...ct)) } });
  const prf = await fake.output(record.credentialId, record.prfSalt);
  await assert.rejects(s.unlockWithPrf(tampered, prf), isPasskey('unusable'));

  // A wrap that opens, but of a key from another account.
  const other = memoryStore();
  await createSession({ store: other }).createAccount('other account');
  const { encKey } = await deriveFromPassword('other account', other.account.kdf);
  const otherKey = await unwrapAccountKey(other.account.wrappedAccountKey, encKey);
  const prf2 = await fake.output(record.credentialId, record.prfSalt);
  const foreign = { ...record, wrappedAccountKey: await wrapAccountKey(otherKey, await deriveFromPrf(prf2.slice())) };
  await assert.rejects(s.unlockWithPrf(foreign, prf2), isPasskey('unusable'));

  assert.equal(s.unlocked, false);
  assert.equal(JSON.stringify([store.account, store.rows, await store.readPasskey()]), before);
  await s.unlock(PW);
  assert.equal(s.vault.items[0].title, 'kept');
});

test('KM-007 AC20 FR16 disabling removes the record; the credential still gives PRF but nothing is left to open', async () => {
  const { store, session, fake, webauthn } = await ready();
  await session.enablePasskey(PW, webauthn);
  const record = await session.passkeyRecord();
  await session.disablePasskey();
  assert.equal(await store.readPasskey(), null);
  assert.equal(await session.passkeyRecord(), null);
  const prf = await getPrf({ credentialId: record.credentialId, salt: record.prfSalt, credentials: fake });
  assert.equal(prf.length, 32);
});

test('KM-007 AC21 FR16 a failed delete keeps the record', async () => {
  const { store, session, webauthn } = await ready();
  await session.enablePasskey(PW, webauthn);
  store.failOn.add('deletePasskey');
  await assert.rejects(session.disablePasskey());
  assert.notEqual(await store.readPasskey(), null);
});

test('KM-007 AC22 FR18 the account key rewrapped under a new password: passkey opens the same data, new password opens, old fails', async () => {
  const { store, session, fake, webauthn } = await ready();
  await session.enablePasskey(PW, webauthn);
  session.lock();
  // Rewrap with core functions only, as KM-009 will: accountKey itself does not change.
  const old = store.account;
  const { encKey } = await deriveFromPassword(PW, old.kdf);
  const accountKey = await unwrapAccountKey(old.wrappedAccountKey, encKey);
  const kdf = newKdf();
  const next = await deriveFromPassword('the new password', kdf);
  await store.updateAccount({ kdf, wrappedAccountKey: await wrapAccountKey(accountKey, next.encKey) });

  const { again } = await unlockByPasskey(store, fake);
  assert.equal(again.vault.items[0].title, 'kept');
  again.lock();
  const byNew = createSession({ store });
  await byNew.unlock('the new password');
  assert.equal(byNew.vault.items[0].title, 'kept');
  await assert.rejects(createSession({ store }).unlock(PW), hasCode('decrypt-failed'));
});

test('KM-007 AC30 NFR02 the PRF output is wiped once used; passkey.js errors never carry the platform text', async () => {
  const { store, session, fake, webauthn } = await ready();
  await session.enablePasskey(PW, webauthn);
  session.lock();
  const { again, prf } = await unlockByPasskey(store, fake);
  assert.ok(prf.every((b) => b === 0));
  // NFR02: the open session holds no account key, under any name.
  assert.ok(!Object.keys(again).some((k) => /accountkey/i.test(k)));
  assert.equal(again.accountKey, undefined);
  for (const name of ['NotAllowedError', 'AbortError', 'SecurityError', 'NotSupportedError', 'InvalidStateError', 'TypeError']) {
    fake.rejectGet = name;
    const err = await getPrf({ credentialId: new Uint8Array(16), salt: new Uint8Array(32), credentials: fake }).catch((e) => e);
    assert.ok(err instanceof PasskeyError, name);
    assert.ok(!err.message.includes('raw platform text'), name);
  }
  const codes = {};
  for (const name of ['NotAllowedError', 'AbortError', 'SecurityError', 'NotSupportedError', 'InvalidStateError']) {
    fake.rejectCreate = name;
    codes[name] = (await createCredential({ salt: new Uint8Array(32), credentials: fake }).catch((e) => e)).code;
  }
  assert.deepEqual(codes, { NotAllowedError: 'cancelled', AbortError: 'aborted', SecurityError: 'unsupported', NotSupportedError: 'unsupported', InvalidStateError: 'failed' });
});

test('KM-007 AC09 FR09 isAvailable needs PublicKeyCredential and navigator.credentials', () => {
  assert.equal(isAvailable({ navigator: {} }), false);
  assert.equal(isAvailable({ PublicKeyCredential: function () {}, navigator: {} }), false);
  assert.equal(isAvailable({ PublicKeyCredential: function () {}, navigator: { credentials: { create() {}, get() {} } } }), true);
});

test('KM-007 spec §3.2 a record that is not the shape of docs/03 §3 counts as none', () => {
  const good = { credentialId: 'AQID', prfSalt: btoa('x'.repeat(32)), wrappedAccountKey: { iv: 'aXY=', ct: 'Y3Q=' } };
  assert.notEqual(readPasskeyRecord(good), null);
  for (const bad of [null, 'x', {}, { ...good, credentialId: '' }, { ...good, prfSalt: btoa('short') }, { ...good, credentialId: '***' }, { ...good, wrappedAccountKey: null }, { ...good, wrappedAccountKey: { iv: 1, ct: 'x' } }]) {
    assert.equal(readPasskeyRecord(bad), null, JSON.stringify(bad));
  }
});
