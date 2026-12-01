'use strict';
/**
 * Multi-tenant helpers.
 *
 * RULE: every shop-scoped table has shop_id, and every API query filters
 * by it. These helpers are the single place that rule lives so a route
 * cannot forget it — see tests/isolation.test.js, which asserts every
 * staff/public route file references shop_id.
 */

/** WHERE fragment + params for "this row belongs to shop $n". */
function shopFilter(shopId, paramIndex = 1) {
  return { clause: `shop_id = $${paramIndex}`, params: [shopId] };
}

/** Slug: lowercase letters, digits, hyphens only; used in public URLs. */
function isValidSlug(slug) {
  return typeof slug === 'string' && /^[a-z0-9][a-z0-9-]{1,62}$/.test(slug);
}

function isValidHttpsUrl(url) {
  if (url === null || url === undefined || url === '') return true; // nullable
  try {
    const u = new URL(url);
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Normalise a UK-ish phone to digits for matching (never store formatted). */
function normalisePhone(phone) {
  return String(phone || '').replace(/[^0-9+]/g, '');
}

module.exports = { shopFilter, isValidSlug, isValidHttpsUrl, normalisePhone };
