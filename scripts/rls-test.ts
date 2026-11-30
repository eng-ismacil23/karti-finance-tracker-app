/* eslint-disable no-console */
/**
 * Karti Auth & RLS Acceptance Tests (Spec Section 5.9)
 * Usage (staging only — requires 3 test accounts):
 *   TEST_A_EMAIL=a@test TEST_A_PW=... TEST_B_EMAIL=b@test TEST_B_PW=... TEST_ADMIN_EMAIL=root@test TEST_ADMIN_PW=... npx tsx scripts/rls-test.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq > 0 && !process.env[t.slice(0, eq).trim()]) {
      process.env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
    }
  }
}

const url = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

if (!url || !anonKey) {
  console.error('Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY first.');
  process.exit(1);
}

const mkClient = () =>
  createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function main() {
  const anon = mkClient();

  // Test 10: Anon key alone reads nothing
  const { data: anonTx } = await anon.from('transactions').select('*');
  assert.equal(anonTx?.length ?? 0, 0, 'Test 10 failed: anon should read 0 transactions');
  console.log('PASS Test 10: Anon reads 0 rows');

  // Test 4a: Unauthenticated call to admin-users returns 401
  const res401 = await fetch(`${url}/functions/v1/admin-users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: anonKey },
    body: JSON.stringify({ action: 'list' }),
  });
  assert.equal(res401.status, 401, 'Test 4a failed: expected 401 without token');
  console.log('PASS Test 4a: Unauthenticated admin-users returns 401');

  const aEmail = process.env.TEST_A_EMAIL;
  const aPw = process.env.TEST_A_PW;
  const bEmail = process.env.TEST_B_EMAIL;
  const bPw = process.env.TEST_B_PW;

  if (!aEmail || !aPw || !bEmail || !bPw) {
    console.log('Skipping authenticated multi-user tests (set TEST_A_EMAIL/PW, TEST_B_EMAIL/PW to run all 11).');
    return;
  }

  const clientA = mkClient();
  const { data: authA, error: errA } = await clientA.auth.signInWithPassword({
    email: aEmail,
    password: aPw,
  });
  assert.ifError(errA);
  const uidA = authA.user!.id;

  const clientB = mkClient();
  const { data: authB, error: errB } = await clientB.auth.signInWithPassword({
    email: bEmail,
    password: bPw,
  });
  assert.ifError(errB);
  const uidB = authB.user!.id;

  // Test 2: A cannot insert transaction with user_id = B
  const { error: crossInsertErr } = await clientA.from('transactions').insert({
    user_id: uidB,
    type: 'expense',
    amount: 10,
    description: 'Cross-user test',
    occurred_on: '2026-11-30',
  });
  assert.ok(crossInsertErr, 'Test 2 failed: cross-user insert must fail');
  console.log('PASS Test 2: Cross-user insert blocked');

  // Test 3: A cannot self-promote to admin
  const { error: privErr } = await clientA
    .from('profiles')
    .update({ role: 'admin' })
    .eq('id', uidA);
  assert.ok(privErr, 'Test 3 failed: role self-escalation must fail');
  console.log('PASS Test 3: Role self-escalation blocked by trigger');

  // Test 4b: A calling admin-users returns 403
  const { data: sessA } = await clientA.auth.getSession();
  const res403 = await fetch(`${url}/functions/v1/admin-users`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${sessA.session!.access_token}`,
    },
    body: JSON.stringify({ action: 'list' }),
  });
  assert.equal(res403.status, 403, 'Test 4b failed: non-admin must get 403');
  console.log('PASS Test 4b: Non-admin admin-users returns 403');

  // Test 8a: User cannot read audit_logs
  const { data: userAudit } = await clientA.from('audit_logs').select('*');
  assert.equal(userAudit?.length ?? 0, 0, 'Test 8a failed: user should read 0 audit_logs');
  console.log('PASS Test 8a: User reads 0 audit_logs');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
