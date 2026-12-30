import test from 'node:test';
import assert from 'node:assert/strict';
import {
  amountsMatch,
  canUseAssistantMode,
  capThinkingLevelForTier,
  computeExtendedProExpiry,
  getPlanById,
  isAdminEmail,
  isProActive,
  isValidEmail,
  PRO_BENEFITS_EN,
  PRO_PLANS,
} from './plans.ts';

test('PRO_PLANS matches requested USD pricing ($6, $25, $48)', () => {
  assert.equal(PRO_PLANS.length, 3);
  assert.equal(getPlanById('pro_1m')?.amountUsd, 6);
  assert.equal(getPlanById('pro_6m')?.amountUsd, 25);
  assert.equal(getPlanById('pro_1y')?.amountUsd, 48);
  assert.ok(PRO_BENEFITS_EN.length >= 4);
});

test('isAdminEmail matches all 3 configured owner Gmail addresses case-insensitively', () => {
  assert.equal(isAdminEmail('rokikacambo@gmail.com'), true);
  assert.equal(isAdminEmail('SWEN93562@GMAIL.COM'), true);
  assert.equal(isAdminEmail(' bong93613@gmail.com '), true);
  assert.equal(isAdminEmail('someoneelse@gmail.com'), false);
});

test('isValidEmail accepts standard emails and rejects malformed input', () => {
  assert.equal(isValidEmail('user@example.com'), true);
  assert.equal(isValidEmail('bad-email'), false);
  assert.equal(isValidEmail(''), false);
});

test('isProActive grants free Pro to admins and active subscribers only', () => {
  const now = Date.parse('2026-12-30T00:00:00Z');
  assert.equal(isProActive({ isAdmin: true, proExpiresAt: null }, now), true);
  assert.equal(isProActive({ isAdmin: false, proExpiresAt: '2027-01-30T00:00:00Z' }, now), true);
  assert.equal(isProActive({ isAdmin: false, proExpiresAt: '2026-12-01T00:00:00Z' }, now), false);
  assert.equal(isProActive({ isAdmin: false, proExpiresAt: null }, now), false);
  assert.equal(isProActive(null, now), false);
});

test('computeExtendedProExpiry stacks onto active subscription or starts from now', () => {
  const now = Date.parse('2026-12-30T00:00:00Z');
  const fromNow = computeExtendedProExpiry(null, 30, now);
  assert.equal(fromNow, '2027-01-29T00:00:00.000Z');

  const stacked = computeExtendedProExpiry('2027-01-10T00:00:00.000Z', 30, now);
  assert.equal(stacked, '2027-02-09T00:00:00.000Z');
});

test('amountsMatch compares currency amounts to the cent', () => {
  assert.equal(amountsMatch(6, 6), true);
  assert.equal(amountsMatch(6, '6.00'), true);
  assert.equal(amountsMatch(25, 24.99), false);
  assert.equal(amountsMatch(48, 'abc'), false);
});

test('canUseAssistantMode locks Pro (deep) mode strictly to Pro/Admin accounts', () => {
  assert.equal(canUseAssistantMode('deep', false), false);
  assert.equal(canUseAssistantMode('deep', true), true);
  assert.equal(canUseAssistantMode('auto', false), true);
  assert.equal(canUseAssistantMode('fast', false), true);
  assert.equal(canUseAssistantMode('code', false), true);
  assert.equal(canUseAssistantMode('security', false), true);
});

test('capThinkingLevelForTier caps high thinking to medium for non-Pro accounts', () => {
  assert.equal(capThinkingLevelForTier('high', false), 'medium');
  assert.equal(capThinkingLevelForTier('medium', false), 'medium');
  assert.equal(capThinkingLevelForTier('low', false), 'low');
  assert.equal(capThinkingLevelForTier('minimal', false), 'minimal');
  assert.equal(capThinkingLevelForTier('high', true), 'high');
});
