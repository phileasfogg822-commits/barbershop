'use strict';
/**
 * Auth: bcrypt password hashing (never plain, never SHA-256 alone) + JWT.
 * JWT payload: { sub: userId, shop_id, role, barber_id? }.
 * Tokens expire in 12h; staff tokens are checked against their shop on
 * every request (requireShopMatch).
 */
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

function jwtSecret() {
  // Read at call time, not module load, so tests can set it and so a
  // missing secret fails loudly at sign/verify time, never silently.
  return process.env.JWT_SECRET || '';
}

const BCRYPT_ROUNDS = 12;

function hashPassword(plain) {
  if (!plain || plain.length < 8) {
    throw new Error('Password must be at least 8 characters');
  }
  return bcrypt.hashSync(plain, BCRYPT_ROUNDS);
}

function verifyPassword(plain, hash) {
  if (!plain || !hash) return false;
  return bcrypt.compareSync(plain, hash);
}

function signToken(user) {
  const secret = jwtSecret();
  if (!secret) throw new Error('JWT_SECRET is not set');
  return jwt.sign(
    { sub: user.id, shop_id: user.shop_id, role: user.role, barber_id: user.barber_id || null },
    secret,
    { expiresIn: '12h' }
  );
}

function verifyToken(token) {
  return jwt.verify(token, jwtSecret());
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.user = verifyToken(token);
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions for this role' });
    }
    return next();
  };
}

/**
 * Multi-tenant guard: the shop in the URL must be the caller's shop.
 * Every staff route is mounted under /api/shops/:shopId — this middleware
 * is the second line of defence behind the per-query shop_id filter.
 */
function requireShopMatch(req, res, next) {
  if (String(req.user.shop_id) !== String(req.params.shopId)) {
    return res.status(403).json({ error: 'Shop mismatch: you do not belong to this shop' });
  }
  return next();
}

module.exports = { hashPassword, verifyPassword, signToken, verifyToken, requireAuth, requireRole, requireShopMatch };
