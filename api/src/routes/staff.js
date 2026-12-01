'use strict';
/**
 * Staff routes — all under /api/shops/:shopId, all require a JWT for THAT
 * shop (requireShopMatch) plus the role for the action. Every query filters
 * by shop_id. Barber role: bookings list is restricted to their own
 * bookings (barber_id = token barber_id) and they cannot see other
 * barbers' customers.
 */
const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { pool } = require('../db');
const { requireAuth, requireRole, requireShopMatch, hashPassword } = require('../auth');
const { canCancel } = require('../availability');
const { queueNotification, audit } = require('../notify');
const { isValidHttpsUrl } = require('../tenant');

const router = express.Router({ mergeParams: true });
router.use(requireAuth, requireShopMatch);

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
const upload = multer({
  dest: UPLOADS_DIR,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.mimetype)) {
      return cb(new Error('Only PNG, JPEG, WebP or GIF images are allowed'));
    }
    cb(null, true);
  },
});

function publicUrl(req, file) {
  return `/uploads/${file.filename}`;
}

// ---------- Dashboard ----------
router.get('/dashboard', requireRole('owner', 'manager', 'barber', 'receptionist'), async (req, res, next) => {
  try {
    const { shopId } = req.params;
    const today = new Date().toISOString().slice(0, 10);
    const barberFilter = req.user.role === 'barber' && req.user.barber_id
      ? ` AND barber_id = '${req.user.barber_id}'` : '';
    // barberFilter is built from the verified JWT only — never user input.
    const todayCount = await pool.query(
      `SELECT count(*)::int AS n FROM bookings WHERE shop_id = $1 AND (starts_at AT TIME ZONE 'Europe/London')::date = $2::date AND status NOT IN ('cancelled','no_show')${barberFilter}`,
      [shopId, today]
    );
    const upcoming = await pool.query(
      `SELECT b.*, s.name AS service_name, br.name AS barber_name FROM bookings b
       JOIN services s ON s.id = b.service_id JOIN barbers br ON br.id = b.barber_id
       WHERE b.shop_id = $1 AND b.starts_at >= now() AND b.status NOT IN ('cancelled','no_show')${barberFilter}
       ORDER BY b.starts_at ASC LIMIT 20`,
      [shopId]
    );
    const revenue = await pool.query(
      `SELECT coalesce(sum(s.price_pence),0)::int AS total_pence FROM bookings b
       JOIN services s ON s.id = b.service_id
       WHERE b.shop_id = $1 AND b.status = 'completed'${barberFilter}`,
      [shopId]
    );
    return res.json({
      today_count: todayCount.rows[0].n,
      upcoming: upcoming.rows,
      completed_revenue_pence: revenue.rows[0].total_pence,
    });
  } catch (err) { return next(err); }
});

// ---------- Shop settings (owner/manager) ----------
router.get('/settings', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM shops WHERE id = $1', [req.params.shopId]);
    if (!rows.length) return res.status(404).json({ error: 'Shop not found' });
    const shop = { ...rows[0] };
    return res.json({ shop });
  } catch (err) { return next(err); }
});

const SETTINGS_FIELDS = [
  'name', 'legal_name', 'tagline', 'email', 'address', 'phone', 'whatsapp_number',
  'brand_colour', 'currency', 'opening_hours', 'slot_length_min',
  'deposit_amount_pence', 'deposit_note', 'cancellation_notice_hours', 'no_show_policy',
  'instagram_url', 'facebook_url', 'google_maps_url',
  'whatsapp_reminder_hours', 'whatsapp_confirm_template', 'whatsapp_reminder_template',
  'whatsapp_verification_status', 'retention_months', 'is_listed',
];
router.put('/settings', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const sets = [];
    const params = [];
    for (const f of SETTINGS_FIELDS) {
      if (req.body[f] === undefined) continue;
      if ((f === 'instagram_url' || f === 'facebook_url' || f === 'google_maps_url') && req.body[f] && !isValidHttpsUrl(req.body[f])) {
        return res.status(400).json({ error: `${f} must be a valid https URL` });
      }
      if (f === 'whatsapp_verification_status' && !['not_started', 'pending', 'verified'].includes(req.body[f])) {
        return res.status(400).json({ error: 'Invalid whatsapp_verification_status' });
      }
      params.push(f === 'opening_hours' ? JSON.stringify(req.body[f]) : req.body[f]);
      sets.push(`${f} = $${params.length}`);
    }
    if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
    params.push(req.params.shopId);
    const { rows } = await pool.query(
      `UPDATE shops SET ${sets.join(', ')}, updated_at = now() WHERE id = $${params.length} RETURNING *`,
      params
    );
    await audit(pool, { shop_id: req.params.shopId, user_id: req.user.sub, action: 'settings_updated', entity: 'shop', entity_id: req.params.shopId });
    return res.json({ shop: rows[0] });
  } catch (err) { return next(err); }
});

// Logo upload (§13.2) + barber photo (§13.7) — stored files, own domain.
router.post('/logo', requireRole('owner', 'manager'), upload.single('logo'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image uploaded' });
    const url = publicUrl(req, req.file);
    await pool.query('UPDATE shops SET logo_url = $1, updated_at = now() WHERE id = $2', [url, req.params.shopId]);
    return res.json({ logo_url: url });
  } catch (err) { return next(err); }
});
router.delete('/logo', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    await pool.query('UPDATE shops SET logo_url = NULL WHERE id = $1', [req.params.shopId]);
    return res.json({ ok: true });
  } catch (err) { return next(err); }
});
router.post('/barbers/:barberId/photo', requireRole('owner', 'manager'), upload.single('photo'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image uploaded' });
    const url = publicUrl(req, req.file);
    const { rows } = await pool.query(
      'UPDATE barbers SET photo_url = $1 WHERE id = $2 AND shop_id = $3 RETURNING id',
      [url, req.params.barberId, req.params.shopId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Barber not found' });
    return res.json({ photo_url: url });
  } catch (err) { return next(err); }
});

// ---------- Services ----------
router.get('/services', requireRole('owner', 'manager', 'barber', 'receptionist'), async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM services WHERE shop_id = $1 ORDER BY name', [req.params.shopId]);
    return res.json({ services: rows });
  } catch (err) { return next(err); }
});
router.post('/services', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const { name, description, price_pence, duration_min } = req.body || {};
    if (!name || price_pence === undefined || !duration_min) return res.status(400).json({ error: 'name, price_pence and duration_min are required' });
    const { rows } = await pool.query(
      'INSERT INTO services (shop_id, name, description, price_pence, duration_min) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [req.params.shopId, name, description || null, price_pence, duration_min]
    );
    await audit(pool, { shop_id: req.params.shopId, user_id: req.user.sub, action: 'service_created', entity: 'service', entity_id: rows[0].id });
    return res.status(201).json({ service: rows[0] });
  } catch (err) { return next(err); }
});
router.put('/services/:id', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const { name, description, price_pence, duration_min, active } = req.body || {};
    const { rows } = await pool.query(
      `UPDATE services SET name = coalesce($1, name), description = coalesce($2, description),
         price_pence = coalesce($3, price_pence), duration_min = coalesce($4, duration_min),
         active = coalesce($5, active)
       WHERE id = $6 AND shop_id = $7 RETURNING *`,
      [name ?? null, description ?? null, price_pence ?? null, duration_min ?? null, active ?? null, req.params.id, req.params.shopId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Service not found' });
    return res.json({ service: rows[0] });
  } catch (err) { return next(err); }
});
router.delete('/services/:id', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const { rows } = await pool.query('DELETE FROM services WHERE id = $1 AND shop_id = $2 RETURNING id', [req.params.id, req.params.shopId]);
    if (!rows.length) return res.status(404).json({ error: 'Service not found' });
    return res.json({ ok: true });
  } catch (err) { return next(err); }
});

// ---------- Barbers + rota + assignment ----------
router.get('/barbers', requireRole('owner', 'manager', 'barber', 'receptionist'), async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM barbers WHERE shop_id = $1 ORDER BY name', [req.params.shopId]);
    return res.json({ barbers: rows });
  } catch (err) { return next(err); }
});
router.post('/barbers', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const { name, role, bio } = req.body || {};
    if (!name) return res.status(400).json({ error: 'name is required' });
    const { rows } = await pool.query(
      'INSERT INTO barbers (shop_id, name, role, bio) VALUES ($1,$2,$3,$4) RETURNING *',
      [req.params.shopId, name, role || null, bio || null]
    );
    return res.status(201).json({ barber: rows[0] });
  } catch (err) { return next(err); }
});
router.put('/barbers/:id', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const { name, role, bio, active } = req.body || {};
    const { rows } = await pool.query(
      `UPDATE barbers SET name = coalesce($1, name), role = coalesce($2, role),
         bio = coalesce($3, bio), active = coalesce($4, active)
       WHERE id = $5 AND shop_id = $6 RETURNING *`,
      [name ?? null, role ?? null, bio ?? null, active ?? null, req.params.id, req.params.shopId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Barber not found' });
    return res.json({ barber: rows[0] });
  } catch (err) { return next(err); }
});
router.delete('/barbers/:id', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const { rows } = await pool.query('DELETE FROM barbers WHERE id = $1 AND shop_id = $2 RETURNING id', [req.params.id, req.params.shopId]);
    if (!rows.length) return res.status(404).json({ error: 'Barber not found' });
    return res.json({ ok: true });
  } catch (err) { return next(err); }
});
// Service → barber assignment (§13.5): replace the barber's service set.
router.put('/barbers/:id/services', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const { service_ids } = req.body || {};
    if (!Array.isArray(service_ids)) return res.status(400).json({ error: 'service_ids must be an array' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const owns = await client.query('SELECT 1 FROM barbers WHERE id = $1 AND shop_id = $2', [req.params.id, req.params.shopId]);
      if (!owns.rows.length) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Barber not found' }); }
      await client.query('DELETE FROM barber_services WHERE barber_id = $1', [req.params.id]);
      for (const sid of service_ids) {
        await client.query(
          `INSERT INTO barber_services (barber_id, service_id)
           SELECT $1, $2 WHERE EXISTS (SELECT 1 FROM services WHERE id = $2 AND shop_id = $3)
           ON CONFLICT DO NOTHING`,
          [req.params.id, sid, req.params.shopId]
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    return res.json({ ok: true });
  } catch (err) { return next(err); }
});
router.get('/barbers/:id/services', requireRole('owner', 'manager', 'barber', 'receptionist'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT s.* FROM services s JOIN barber_services bs ON bs.service_id = s.id WHERE bs.barber_id = $1 AND s.shop_id = $2 ORDER BY s.name',
      [req.params.id, req.params.shopId]
    );
    return res.json({ services: rows });
  } catch (err) { return next(err); }
});
// Rota / breaks / holidays (§13.4).
router.get('/barbers/:id/rota', requireRole('owner', 'manager', 'barber', 'receptionist'), async (req, res, next) => {
  try {
    const rota = await pool.query('SELECT * FROM barber_rota WHERE shop_id = $1 AND barber_id = $2 ORDER BY day_of_week', [req.params.shopId, req.params.id]);
    const breaks = await pool.query('SELECT * FROM barber_breaks WHERE shop_id = $1 AND barber_id = $2 ORDER BY day_of_week, start_time', [req.params.shopId, req.params.id]);
    const holidays = await pool.query('SELECT * FROM barber_holidays WHERE shop_id = $1 AND barber_id = $2 ORDER BY date_from', [req.params.shopId, req.params.id]);
    return res.json({ rota: rota.rows, breaks: breaks.rows, holidays: holidays.rows });
  } catch (err) { return next(err); }
});
router.put('/barbers/:id/rota', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const { rota } = req.body || {};
    if (!Array.isArray(rota)) return res.status(400).json({ error: 'rota must be an array of {day_of_week,start_time,end_time,is_day_off}' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM barber_rota WHERE shop_id = $1 AND barber_id = $2', [req.params.shopId, req.params.id]);
      for (const r of rota) {
        await client.query(
          `INSERT INTO barber_rota (shop_id, barber_id, day_of_week, start_time, end_time, is_day_off)
           VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (barber_id, day_of_week) DO NOTHING`,
          [req.params.shopId, req.params.id, r.day_of_week, r.start_time, r.end_time, !!r.is_day_off]
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    return res.json({ ok: true });
  } catch (err) { return next(err); }
});
router.post('/barbers/:id/breaks', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const { day_of_week, start_time, end_time } = req.body || {};
    const { rows } = await pool.query(
      'INSERT INTO barber_breaks (shop_id, barber_id, day_of_week, start_time, end_time) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [req.params.shopId, req.params.id, day_of_week, start_time, end_time]
    );
    return res.status(201).json({ break: rows[0] });
  } catch (err) { return next(err); }
});
router.delete('/barbers/:id/breaks/:breakId', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    await pool.query('DELETE FROM barber_breaks WHERE id = $1 AND shop_id = $2 AND barber_id = $3', [req.params.breakId, req.params.shopId, req.params.id]);
    return res.json({ ok: true });
  } catch (err) { return next(err); }
});
router.post('/barbers/:id/holidays', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const { date_from, date_to, reason } = req.body || {};
    const { rows } = await pool.query(
      'INSERT INTO barber_holidays (shop_id, barber_id, date_from, date_to, reason) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [req.params.shopId, req.params.id, date_from, date_to, reason || null]
    );
    return res.status(201).json({ holiday: rows[0] });
  } catch (err) { return next(err); }
});
router.delete('/barbers/:id/holidays/:holidayId', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    await pool.query('DELETE FROM barber_holidays WHERE id = $1 AND shop_id = $2 AND barber_id = $3', [req.params.holidayId, req.params.shopId, req.params.id]);
    return res.json({ ok: true });
  } catch (err) { return next(err); }
});

// ---------- Bookings (staff) ----------
router.get('/bookings', requireRole('owner', 'manager', 'barber', 'receptionist'), async (req, res, next) => {
  try {
    const { date, status } = req.query;
    const params = [req.params.shopId];
    let where = 'b.shop_id = $1';
    // Barber sees only own bookings.
    if (req.user.role === 'barber' && req.user.barber_id) {
      params.push(req.user.barber_id);
      where += ` AND b.barber_id = $${params.length}`;
    }
    if (date) { params.push(date); where += ` AND (b.starts_at AT TIME ZONE 'Europe/London')::date = $${params.length}::date`; }
    if (status) { params.push(status); where += ` AND b.status = $${params.length}`; }
    const { rows } = await pool.query(
      `SELECT b.*, s.name AS service_name, br.name AS barber_name FROM bookings b
       JOIN services s ON s.id = b.service_id JOIN barbers br ON br.id = b.barber_id
       WHERE ${where} ORDER BY b.starts_at ASC LIMIT 200`,
      params
    );
    return res.json({ bookings: rows });
  } catch (err) { return next(err); }
});
router.put('/bookings/:id/status', requireRole('owner', 'manager', 'barber', 'receptionist'), async (req, res, next) => {
  try {
    const { status } = req.body || {};
    const allowed = ['confirmed', 'in_progress', 'completed', 'no_show'];
    if (!allowed.includes(status)) return res.status(400).json({ error: `status must be one of ${allowed.join(', ')}` });
    const params = [status, req.params.id, req.params.shopId];
    let extra = '';
    if (req.user.role === 'barber' && req.user.barber_id) {
      params.push(req.user.barber_id);
      extra = ` AND barber_id = $${params.length}`;
    }
    const { rows } = await pool.query(
      `UPDATE bookings SET status = $1 WHERE id = $2 AND shop_id = $3${extra} RETURNING *`,
      params
    );
    if (!rows.length) return res.status(404).json({ error: 'Booking not found' });
    await audit(pool, { shop_id: req.params.shopId, user_id: req.user.sub, action: `booking_${status}`, entity: 'booking', entity_id: rows[0].id });
    return res.json({ booking: rows[0] });
  } catch (err) { return next(err); }
});
router.post('/bookings/:id/cancel', requireRole('owner', 'manager', 'barber', 'receptionist'), async (req, res, next) => {
  try {
    const { override } = req.body || {};
    const { rows } = await pool.query('SELECT * FROM bookings WHERE id = $1 AND shop_id = $2', [req.params.id, req.params.shopId]);
    if (!rows.length) return res.status(404).json({ error: 'Booking not found' });
    const b = rows[0];
    if (req.user.role === 'barber' && req.user.barber_id && b.barber_id !== req.user.barber_id) {
      return res.status(403).json({ error: 'Barbers can only cancel their own bookings' });
    }
    const shop = await pool.query('SELECT cancellation_notice_hours FROM shops WHERE id = $1', [req.params.shopId]);
    const isOwnerOverride = !!override && req.user.role === 'owner';
    const check = canCancel(b.starts_at, new Date(), shop.rows[0]?.cancellation_notice_hours ?? 4, isOwnerOverride);
    if (!check.allowed) return res.status(400).json({ error: check.reason });
    await pool.query("UPDATE bookings SET status = 'cancelled' WHERE id = $1", [b.id]);
    await queueNotification(pool, { shop_id: req.params.shopId, booking_id: b.id, channel: 'in_app', type: 'booking_cancelled', recipient: b.customer_phone, body: 'Your booking was cancelled by the shop.' });
    await audit(pool, { shop_id: req.params.shopId, user_id: req.user.sub, action: 'booking_cancelled', entity: 'booking', entity_id: b.id, detail: { override: isOwnerOverride } });
    return res.json({ ok: true });
  } catch (err) { return next(err); }
});

// ---------- Customers ----------
router.get('/customers', requireRole('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, phone, email, reminder_opt_in, consent_given_at, created_at FROM customers WHERE shop_id = $1 ORDER BY created_at DESC LIMIT 200',
      [req.params.shopId]
    );
    return res.json({ customers: rows });
  } catch (err) { return next(err); }
});

// ---------- Accounts (sub-accounts under this shop) ----------
router.get('/accounts', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, email, role, barber_id, created_at FROM users WHERE shop_id = $1 ORDER BY created_at',
      [req.params.shopId]
    );
    return res.json({ users: rows });
  } catch (err) { return next(err); }
});
router.post('/accounts', requireRole('owner'), async (req, res, next) => {
  try {
    const { name, email, password, role, barber_id } = req.body || {};
    if (!name || !email || !password || !role) return res.status(400).json({ error: 'name, email, password and role are required' });
    if (!['manager', 'barber', 'receptionist'].includes(role)) {
      return res.status(400).json({ error: 'Only owner can create accounts, and only manager/barber/receptionist roles (owner is created in setup)' });
    }
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    const { rows } = await pool.query(
      `INSERT INTO users (shop_id, name, email, password_hash, role, barber_id)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, name, email, role, barber_id`,
      [req.params.shopId, name, email, hashPassword(password), role, barber_id || null]
    );
    await audit(pool, { shop_id: req.params.shopId, user_id: req.user.sub, action: 'account_created', entity: 'user', entity_id: rows[0].id, detail: { role } });
    return res.status(201).json({ user: rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'That email is already used in this shop' });
    return next(err);
  }
});

// ---------- Notifications (in-app) ----------
router.get('/notifications', requireRole('owner', 'manager', 'barber', 'receptionist'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM notifications WHERE shop_id = $1 ORDER BY created_at DESC LIMIT 100',
      [req.params.shopId]
    );
    return res.json({ notifications: rows });
  } catch (err) { return next(err); }
});

module.exports = router;
