'use strict';
/**
 * Express app factory. Security headers (SPEC §4): HSTS + strict
 * same-origin CSP, X-Frame-Options, nosniff, Referrer-Policy. No cookies
 * for visitors, no trackers, no third-party fonts.
 */
const express = require('express');
const cors = require('cors');
const path = require('path');
const publicRoutes = require('./routes/public');
const authRoutes = require('./routes/auth');
const staffRoutes = require('./routes/staff');
const gdprRoutes = require('./routes/gdpr');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; frame-ancestors 'none'");
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
  app.use(express.json({ limit: '1mb' }));

  // Uploaded logos / barber photos, served from our own domain.
  app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), { maxAge: '1d' }));

  app.get('/api/health', (req, res) => res.json({ ok: true, service: 'barber-shop-api' }));
  // GET /api/shop?slug=… exposes only owner_password_set — never the hash (§13.1).
  app.get('/api/shop', async (req, res, next) => {
    try {
      const { slug } = req.query;
      if (!slug) return res.status(400).json({ error: 'slug is required' });
      const { pool } = require('./db');
      const shop = await pool.query('SELECT id FROM shops WHERE slug = $1', [slug]);
      if (!shop.rows.length) return res.status(404).json({ error: 'Shop not found' });
      const owner = await pool.query(
        "SELECT 1 FROM users WHERE shop_id = $1 AND role = 'owner' LIMIT 1",
        [shop.rows[0].id]
      );
      return res.json({ owner_password_set: owner.rows.length > 0 });
    } catch (err) { return next(err); }
  });
  // Public shop routes live under /api/public (NOT /api/shops — that prefix
  // belongs to the staff router below). Mounting them at /api would collide.
  app.use('/api/public', publicRoutes);
  app.use('/api', authRoutes);
  app.use('/api', gdprRoutes);
  app.use('/api/shops/:shopId', staffRoutes);

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // Error handler — never leak stack traces or SQL to the client.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error('[api]', err.message);
    if (err.message && err.message.includes('Only PNG, JPEG')) {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Something went wrong — please try again' });
  });
  return app;
}

module.exports = { createApp };
