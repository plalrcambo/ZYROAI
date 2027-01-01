import test from 'node:test';
import assert from 'node:assert/strict';
import { FilePaymentStore, toPublicUser } from './paymentStore.ts';

test('email/password register, duplicate detection, login, session restore, and logout', async () => {
  const store = new FilePaymentStore(null);

  // 1. Register brand-new email/password account
  const created = await store.createUser('Student@Gmail.com', 'Secret123');
  assert.equal(created.email, 'student@gmail.com');
  assert.equal(created.isAdmin, false);
  assert.equal(toPublicUser(created).isPro, false);

  // 2. Duplicate registration throws email_exists so UI switches cleanly to Sign In
  await assert.rejects(
    () => store.createUser('student@gmail.com', 'AnotherPass1'),
    (err: { code?: string }) => err?.code === 'email_exists'
  );

  // 3. Wrong password is rejected; correct password succeeds
  assert.equal(await store.verifyUserCredentials('student@gmail.com', 'WrongPass'), null);
  const verified = await store.verifyUserCredentials('STUDENT@gmail.com', 'Secret123');
  assert.ok(verified);
  assert.equal(verified.id, created.id);

  // 4. Persistent session token restores user until explicitly logged out
  const { token } = await store.createSession(verified.id, 90);
  const restored = await store.getUserBySessionToken(token);
  assert.ok(restored);
  assert.equal(restored.email, 'student@gmail.com');

  await store.deleteSession(token);
  assert.equal(await store.getUserBySessionToken(token), null);
});

test('owner email registered with password automatically receives admin Pro access', async () => {
  const store = new FilePaymentStore(null);
  const owner = await store.createUser('bong93613@gmail.com', 'OwnerPass123');
  assert.equal(owner.isAdmin, true);
  assert.equal(toPublicUser(owner).isPro, true);
});

test('trusted device supports multi-account switching while isolating other devices and revoking on unlink', async () => {
  const store = new FilePaymentStore(null);
  const alice = await store.createUser('alice@gmail.com', 'AlicePass1');
  const bob = await store.createUser('bob@gmail.com', 'BobPass123');

  const deviceA = 'dev_token_alpha_1234567890abcdef';
  const deviceB = 'dev_token_bravo_9876543210fedcba';

  await store.linkUserToDevice(deviceA, alice.id);
  await store.linkUserToDevice(deviceA, bob.id);

  const usersA = await store.getDeviceUsers(deviceA);
  assert.deepEqual(
    usersA.map((u) => u.email),
    ['bob@gmail.com', 'alice@gmail.com']
  );
  assert.equal(await store.isUserLinkedToDevice(deviceA, alice.id), true);
  assert.equal(await store.isUserLinkedToDevice(deviceB, alice.id), false);

  await store.unlinkUserFromDevice(deviceA, bob.id);
  assert.equal(await store.isUserLinkedToDevice(deviceA, bob.id), false);
  assert.equal(await store.isUserLinkedToDevice(deviceA, alice.id), true);
});

