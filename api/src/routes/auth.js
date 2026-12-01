'use strict';
/**
 * Auth routes + FirstRunSetup (create a new shop + its owner).
 * White-label: nothing is pre-filled — the shop is created EMPTY and the
 * owner fills services/barbers/rota afterwards in the dashboard.
 */
const express = require('express');
const { pool } = require('../db');
const { hashPassword, verifyPassword, signToken } = require('../auth');
const { isValidSlug, isValidHttpsUrl } = require('../tenant');

const router = express.Router();

// POST /api/shops — FirstRunSetup: create shop + owner account (public,
// one-shot: slug must be free). Body: { slug, name, legal_name, email,
// owner_name, owner_email, owner_password, ...optional shop fields }
router.post('/shops', async (req, res, next) => {
  try {
    const b = req.body || {};
    const { slug, name, legal_name, email, owner_name, owner_email, owner_password } = b;
    if (!isValidSlug(slug)) return res.status(400).json({ error: 'slug must be lowercase letters, digits and hyphens (e.g. my-barbers)' });
    if (!name || !owner_name || !owner_email || !owner_password) {
      return res.status(400).json({ error: 'name, owner_name, owner_email and owner_password are required' });
    }
    if (owner_password.length < 8) return res.status(400).json({ error: 'Owner password must be at least 8 characters' });
    for (const [k, v] of [['instagram_url', b.instagram_url], ['facebook_url', b.facebook_url], ['google_maps_url', b.google_maps_url]]) {
      if (v && !isValidHttpsUrl(v)) return res.status(400).json({ error: `${k} must be a valid https URL` });
    }
    const existing = await pool.query('SELECT 1 FROM shops WHERE slug = $1', [slug]);
    if (existing.rows.length) return res.status(409).json({ error: 'That shop address is already taken — pick another slug' });

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const shop = await client.query(
        `INSERT INTO shops (slug, name, legal_name, email, tagline, address, phone,
           whatsapp_number, brand_colour, currency, opening_hours, slot_length_min,
           deposit_amount_pence, deposit_note, cancellation_notice_hours, no_show_policy,
           instagram_url, facebook_url, google_maps_url,
           whatsapp_reminder_hours, whatsapp_confirm_template, whatsapp_reminder_template,
           whatsapp_verification_status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
         RETURNING id, slug, name`,
        [slug, name, legal_name || null, email || null, b.tagline || null, b.address || null,
         b.phone || null, b.whatsapp_number || null, b.brand_colour || '#b45309',
         b.currency || 'GBP', JSON.stringify(b.opening_hours || {}), b.slot_length_min || 15,
         b.deposit_amount_pence || 0, b.deposit_note || null,
         b.cancellation_notice_hours ?? 4, b.no_show_policy || null,
         b.instagram_url || null, b.facebook_url || null, b.google_maps_url || null,
         b.whatsapp_reminder_hours || [24, 2],
         b.whatsapp_confirm_template || null, b.whatsapp_reminder_template || null,
         b.whatsapp_verification_status || 'not_started']
      );
      const shopId = shop.rows[0].id;
      const owner = await client.query(
        `INSERT INTO users (shop_id, name, email, password_hash, role)
         VALUES ($1,$2,$3,$4,'owner') RETURNING id, name, email, role`,
        [shopId, owner_name, owner_email, hashPassword(owner_password)]
      );
      await client.query('COMMIT');
      const token = signToken({ id: owner.rows[0].id, shop_id: shopId, role: 'owner', barber_id: null });
      return res.status(201).json({ shop: shop.rows[0], owner: owner.rows[0], token });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) { return next(err); }
});

// POST /api/auth/login — staff login (shop slug + email + password).
router.post('/auth/login', async (req, res, next) => {
  try {
    const { shop_slug, email, password } = req.body || {};
    if (!shop_slug || !email || !password) {
      return res.status(400).json({ error: 'shop_slug, email and password are required' });
    }
    const shop = await pool.query('SELECT id, slug, name, logo_url, brand_colour FROM shops WHERE slug = $1', [shop_slug]);
    if (!shop.rows.length) return res.status(401).json({ error: 'Invalid shop, email or password' });
    const user = await pool.query(
      'SELECT id, shop_id, name, email, password_hash, role, barber_id FROM users WHERE shop_id = $1 AND email = $2',
      [shop.rows[0].id, email]
    );
    if (!user.rows.length || !verifyPassword(password, user.rows[0].password_hash)) {
      return res.status(401).json({ error: 'Invalid shop, email or password' });
    }
    const u = user.rows[0];
    const token = signToken(u);
    return res.json({
      token,
      user: { id: u.id, name: u.name, email: u.email, role: u.role, barber_id: u.barber_id },
      shop: shop.rows[0],
    });
  } catch (err) { return next(err); }
});

// POST /api/auth/google — DEFERRED (SPEC update 2026-12-01 00:22 PKT).
// The button exists in the UI; real Google OAuth client setup is a later
// step in the owner's Google account. No credentials are invented here.
router.post('/auth/google', (req, res) => {
  return res.status(501).json({
    error: 'GOOGLE_SIGNIN_DEFERRED',
    message: 'Google sign-in is not set up yet — the shop owner enables it later in their Google account. Please book as a guest or ask the shop.',
  });
});

module.exports = router;
