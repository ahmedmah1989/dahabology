// Firestore rules tests. Runs against the local emulator only (project demo-dahabology), never the live project.
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, writeBatch } from 'firebase/firestore';

let env;
const RULES = readFileSync(new URL('../../firebase/firestore.rules', import.meta.url), 'utf8');
const body = (o = { v: 1, items: [] }) => ({ json: JSON.stringify(o) });

before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-dahabology', firestore: { rules: RULES } }); });
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'users/alice/gold/items'), body({ v: 1, items: [{ id: 'a1', grams: 5 }] }));
    await setDoc(doc(db, 'users/alice/gold/inv_abc-123'), body({ v: 1, data: 'xx' }));
  });
});
const alice = () => env.authenticatedContext('alice', { email: 'a@example.com', email_verified: true }).firestore();
const aliceUnverified = () => env.authenticatedContext('alice', { email: 'a@example.com', email_verified: false }).firestore();
const bob = () => env.authenticatedContext('bob', { email: 'b@example.com', email_verified: true }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

test('owner with verified email can read, write and delete own pieces and invoice photos', async () => {
  const db = alice();
  await assertSucceeds(getDoc(doc(db, 'users/alice/gold/items')));
  await assertSucceeds(setDoc(doc(db, 'users/alice/gold/items'), body()));
  await assertSucceeds(setDoc(doc(db, 'users/alice/gold/inv_9f0e2b6c-1d2e-4f00-8a1b-0c2d3e4f5a6b'), body({ v: 1, data: 'img' })));
  await assertSucceeds(getDoc(doc(db, 'users/alice/gold/inv_abc-123')));
  await assertSucceeds(deleteDoc(doc(db, 'users/alice/gold/inv_abc-123')));
});

test('the guard stamp used by the atomic commit is allowed', async () => {
  const db = alice();
  await assertSucceeds(updateDoc(doc(db, 'users/alice/gold/inv_abc-123'), { guard: new Date().toISOString() }));
  const b = writeBatch(db);
  b.set(doc(db, 'users/alice/gold/items'), body());
  b.update(doc(db, 'users/alice/gold/inv_abc-123'), { guard: 'x' });
  await assertSucceeds(b.commit());
});

test('another signed-in user cannot read, write or delete someone else\'s gold', async () => {
  const db = bob();
  await assertFails(getDoc(doc(db, 'users/alice/gold/items')));
  await assertFails(getDoc(doc(db, 'users/alice/gold/inv_abc-123')));
  await assertFails(setDoc(doc(db, 'users/alice/gold/items'), body()));
  await assertFails(deleteDoc(doc(db, 'users/alice/gold/items')));
});

test('signed-out visitors and unverified emails are refused', async () => {
  await assertFails(getDoc(doc(anon(), 'users/alice/gold/items')));
  await assertFails(setDoc(doc(anon(), 'users/alice/gold/items'), body()));
  await assertFails(getDoc(doc(aliceUnverified(), 'users/alice/gold/items')));
  await assertFails(setDoc(doc(aliceUnverified(), 'users/alice/gold/items'), body()));
});

test('nobody can list users or a gold folder', async () => {
  await assertFails(getDocs(collection(alice(), 'users')));
  await assertFails(getDocs(collection(alice(), 'users/alice/gold')));
  await assertFails(getDocs(collection(anon(), 'users')));
});

test('only the known document names and shape are accepted', async () => {
  const db = alice();
  await assertFails(setDoc(doc(db, 'users/alice/gold/other'), body()));
  await assertFails(setDoc(doc(db, 'users/alice/profile/x'), body()));
  await assertFails(setDoc(doc(db, 'users/alice'), body()));
  await assertFails(setDoc(doc(db, 'users/alice/gold/inv_bad/sub/name'), body()));
  await assertFails(setDoc(doc(db, 'users/alice/gold/items'), { json: 5 }));
  await assertFails(setDoc(doc(db, 'users/alice/gold/items'), { json: '{}', admin: true }));
  await assertFails(setDoc(doc(db, 'users/alice/gold/items'), { json: 'x'.repeat(1000001) }));
  await assertFails(setDoc(doc(db, 'anything/x'), body()));
});
