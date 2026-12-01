'use strict';
/**
 * Auth + validation unit tests — no DB needed.
 * - bcrypt is used (never plain / never SHA-256 alone): verify a hash
 *   round-trips and that the stored form is a bcrypt hash.
 * - JWT round-trips the tenant (shop_id) and role.
 * - Slug / URL validators reject bad input.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { hashPassword, verifyPassword, signToken, verifyToken } = require('../src/auth');
const { isValidSlug, isValidHttpsUrl, normalisePhone } = require('../src/tenant');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret-do-not-use-in-production';

test('password hashing is bcrypt and verifies', () => {
  const hash = hashPassword('correct horse battery staple');
  assert.ok(hash.startsWith('$2'), 'hash must be bcrypt ($2a/$2b), never plain or SHA-256 hex');
  assert.notEqual(hash, 'correct horse battery staple');
  assert.equal(hash.length, 60);
  assert.equal(verifyPassword('correct horse battery staple', hash), true);
  assert.equal(verifyPassword('wrong password', hash), false);
});

test('short passwords are rejected', () => {
  assert.throws(() => hashPassword('short'), /at least 8 characters/);
});

test('JWT carries shop_id and role', () => {
  const token = signToken({ id: 'u1', shop_id: 's1', role: 'owner', barber_id: null });
  const decoded = verifyToken(token);
  assert.equal(decoded.shop_id, 's1');
  assert.equal(decoded.role, 'owner');
  assert.equal(decoded.sub, 'u1');
});

test('slug validation', () => {
  assert.equal(isValidSlug('my-barbers'), true);
  assert.equal(isValidSlug('My Barbers'), false);
  assert.equal(isValidSlug('a'), false);
  assert.equal(isValidSlug('shop_with_underscore'), false);
});

test('social links must be https (nullable)', () => {
  assert.equal(isValidHttpsUrl('https://instagram.com/foo'), true);
  assert.equal(isValidHttpsUrl('http://instagram.com/foo'), false);
  assert.equal(isValidHttpsUrl(null), true);
  assert.equal(isValidHttpsUrl(''), true);
  assert.equal(isValidHttpsUrl('not a url'), false);
});

test('phone normalisation strips spaces and dashes', () => {
  assert.equal(normalisePhone('07123 456 789'), '07123456789');
  assert.equal(normalisePhone('+44 7123-456-789'), '+447123456789');
});
