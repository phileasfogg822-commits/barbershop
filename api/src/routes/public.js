'use strict';
/**
 * Public routes — no login. Everything here is scoped by shop slug and
 * only ever exposes PUBLIC data: never customer phones/emails, never hashes.
 */
const express = require('express');
const { pool } = require('../db');
const { computeFreeSlots, canCancel } = require('../availability');
const { queueNotification, audit } = require('../notify');
const { isValidSlug, normalisePhone } = require('../tenant');

const router = express.Router();
const SHOP_TZ = 'Europe/London';

/** Public shop fields only — never email/phone of staff or customers. */
const PUBLIC_SHOP_COLS = `id, slug, name, tagline, address, phone, whatsapp_number,
  brand_colour, currency, logo_url, opening_hours, slot_length_min,
  deposit_amount_pence, deposit_note, cancellation_notice_hours, no_show_policy,
  instagram_url, facebook_url, google_maps_url, legal_name`;

async function getShopBySlug(slug) {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_SHOP_COLS} FROM shops WHERE slug = $1`,
    [slug]
  );
  return rows[0] || null;
}

function shopHoursFor(shop, dateStr) {
  const dow = new Date(`${dateStr}T12:00:00Z`).getUTCDay();
  const hours = shop.opening_hours || {};
  return hours[String(dow)] || null; // {start_time,end_time} or null = closed
}

// GET /api/public/shops — shop directory for the landing page.
router.get('/shops', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT ${PUBLIC_SHOP_COLS} FROM shops WHERE is_listed ORDER BY name ASC`
    );
    return res.json({ shops: rows });
  } catch (err) { return next(err); }
});

// GET /api/public/shops/:slug — public shop page data.
router.get('/shops/:slug', async (req, res, next) => {
  try {
    const shop = await getShopBySlug(req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });
    const services = await pool.query(
      'SELECT id, name, description, price_pence, duration_min FROM services WHERE shop_id = $1 AND active ORDER BY name',
      [shop.id]
    );
    const barbers = await pool.query(
      'SELECT id, name, role, bio, photo_url FROM barbers WHERE shop_id = $1 AND active ORDER BY name',
      [shop.id]
    );
    return res.json({ shop, services: services.rows, barbers: barbers.rows });
  } catch (err) { return next(err); }
});

// GET /api/public/shops/:slug/availability?service_id&date&barber_id?
router.get('/shops/:slug/availability', async (req, res, next) => {
  try {
    const { service_id, date, barber_id } = req.query;
    if (!service_id || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'service_id and date (YYYY-MM-DD) are required' });
    }
    const shop = await getShopBySlug(req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });
    const svc = await pool.query(
      'SELECT id, duration_min FROM services WHERE id = $1 AND shop_id = $2 AND active',
      [service_id, shop.id]
    );
    if (!svc.rows.length) return res.status(404).json({ error: 'Service not found' });
    const duration = svc.rows[0].duration_min;
    const dow = new Date(`${date}T12:00:00Z`).getUTCDay();

    // Barbers who do this service (§13.5): if assignment rows exist, only
    // ticked barbers count; otherwise every active barber does it.
    let barbersQ = `SELECT b.id, b.name, b.photo_url FROM barbers b WHERE b.shop_id = $1 AND b.active`;
    const params = [shop.id];
    if (barber_id) { barbersQ += ' AND b.id = $2'; params.push(barber_id); }
    else {
      barbersQ += ` AND (NOT EXISTS (SELECT 1 FROM barber_services bs WHERE bs.service_id = $${params.length + 1})
        OR EXISTS (SELECT 1 FROM barber_services bs WHERE bs.service_id = $${params.length + 1} AND bs.barber_id = b.id))`;
      params.push(service_id);
    }
    barbersQ += ' ORDER BY b.name';
    const barbers = await pool.query(barbersQ, params);

    const shopHours = shopHoursFor(shop, date);
    const out = [];
    for (const barber of barbers.rows) {
      const rota = await pool.query(
        'SELECT start_time, end_time, is_day_off FROM barber_rota WHERE shop_id = $1 AND barber_id = $2 AND day_of_week = $3',
        [shop.id, barber.id, dow]
      );
      const breaks = await pool.query(
        'SELECT start_time, end_time FROM barber_breaks WHERE shop_id = $1 AND barber_id = $2 AND day_of_week = $3',
        [shop.id, barber.id, dow]
      );
      const holiday = await pool.query(
        'SELECT 1 FROM barber_holidays WHERE shop_id = $1 AND barber_id = $2 AND $3 BETWEEN date_from AND date_to',
        [shop.id, barber.id, date]
      );
      const booked = await pool.query(
        `SELECT to_char(starts_at AT TIME ZONE $3, 'HH24:MI') AS start_time,
                to_char(ends_at AT TIME ZONE $3, 'HH24:MI') AS end_time
         FROM bookings WHERE shop_id = $1 AND barber_id = $2
           AND (starts_at AT TIME ZONE $3)::date = ($4::date) AND status NOT IN ('cancelled','no_show')`,
        [shop.id, barber.id, SHOP_TZ, date]
      );
      out.push({
        barber_id: barber.id,
        barber_name: barber.name,
        photo_url: barber.photo_url,
        slots: computeFreeSlots({
          serviceDurationMin: duration,
          slotLengthMin: shop.slot_length_min || 15,
          shopHours,
          rota: rota.rows[0] || null,
          breaks: breaks.rows,
          onHoliday: holiday.rows.length > 0,
          booked: booked.rows,
        }),
      });
    }
    return res.json({ date, service_id, barbers: out });
  } catch (err) { return next(err); }
});

// POST /api/public/shops/:slug/bookings — guest booking. Consent required.
router.post('/shops/:slug/bookings', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { service_id, barber_id, date, start_time, customer_name, customer_phone, consent_given, reminder_opt_in } = req.body || {};
    if (!consent_given) return res.status(400).json({ error: 'Consent is required to book — please tick the consent box' });
    if (!service_id || !date || !start_time || !customer_name || !customer_phone) {
      return res.status(400).json({ error: 'service_id, date, start_time, customer_name and customer_phone are required' });
    }
    const shop = await getShopBySlug(req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });

    await client.query('BEGIN');
    const svc = await client.query(
      'SELECT id, duration_min, price_pence FROM services WHERE id = $1 AND shop_id = $2 AND active',
      [service_id, shop.id]
    );
    if (!svc.rows.length) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Service not found' }); }
    const duration = svc.rows[0].duration_min;

    // Resolve barber: explicit, or "first available" for this service.
    let barberId = barber_id || null;
    if (!barberId) {
      const avail = await client.query(
        `SELECT b.id FROM barbers b WHERE b.shop_id = $1 AND b.active
         AND (NOT EXISTS (SELECT 1 FROM barber_services bs WHERE bs.service_id = $2)
           OR EXISTS (SELECT 1 FROM barber_services bs WHERE bs.service_id = $2 AND bs.barber_id = b.id))
         ORDER BY b.name LIMIT 1`,
        [shop.id, service_id]
      );
      if (!avail.rows.length) { await client.query('ROLLBACK'); return res.status(400).json({ error: 'No barber offers this service' }); }
      barberId = avail.rows[0].id;
    } else {
      const ok = await client.query(
        `SELECT 1 FROM barbers b WHERE b.id = $1 AND b.shop_id = $2 AND b.active
         AND (NOT EXISTS (SELECT 1 FROM barber_services bs WHERE bs.service_id = $3)
           OR EXISTS (SELECT 1 FROM barber_services bs WHERE bs.service_id = $3 AND bs.barber_id = b.id))`,
        [barberId, shop.id, service_id]
      );
      if (!ok.rows.length) { await client.query('ROLLBACK'); return res.status(400).json({ error: 'That barber does not offer this service' }); }
    }

    // Start/end as timestamptz in the shop timezone (Europe/London).
    const startRes = await client.query(
      "SELECT (($1::date + $2::time) AT TIME ZONE $3) AS starts_at",
      [date, start_time, SHOP_TZ]
    );
    const startsAt = startRes.rows[0].starts_at;
    const endsAt = new Date(new Date(startsAt).getTime() + duration * 60000).toISOString();

    // Transactional overlap check (the exclusion constraint is the backstop).
    const clash = await client.query(
      `SELECT 1 FROM bookings WHERE shop_id = $1 AND barber_id = $2
       AND status NOT IN ('cancelled','no_show') AND starts_at < $4 AND ends_at > $3 LIMIT 1`,
      [shop.id, barberId, startsAt, endsAt]
    );
    if (clash.rows.length) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'That slot has just been taken — please pick another time' });
    }

    const phone = normalisePhone(customer_phone);
    const cust = await client.query(
      `INSERT INTO customers (shop_id, name, phone, consent_given_at, reminder_opt_in)
       VALUES ($1,$2,$3,now(),$4)
       ON CONFLICT (shop_id, phone) DO UPDATE
         SET name = EXCLUDED.name, consent_given_at = now(), reminder_opt_in = EXCLUDED.reminder_opt_in
       RETURNING id`,
      [shop.id, customer_name, phone, !!reminder_opt_in]
    );
    const booking = await client.query(
      `INSERT INTO bookings (shop_id, customer_id, service_id, barber_id, starts_at, ends_at,
         customer_name, customer_phone, consent_given_at, reminder_opt_in,
         deposit_amount_pence, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now(),$9,$10,'booked') RETURNING *`,
      [shop.id, cust.rows[0].id, service_id, barberId, startsAt, endsAt,
       customer_name, phone, !!reminder_opt_in, shop.deposit_amount_pence || 0]
    );
    await client.query('COMMIT');
    const b = booking.rows[0];

    // Notifications: in-app always; WhatsApp only for opted-in customers.
    const confirmText = `Your booking at ${shop.name} is confirmed: ${b.starts_at} with your barber. Reply to change it.`;
    await queueNotification(pool, { shop_id: shop.id, booking_id: b.id, channel: 'in_app', type: 'booking_created', recipient: phone, body: confirmText });
    if (b.reminder_opt_in) {
      await queueNotification(pool, {
        shop_id: shop.id, booking_id: b.id, channel: 'whatsapp', type: 'booking_confirmed',
        recipient: phone, template: shop.whatsapp_confirm_template || null, body: confirmText,
      });
      await audit(pool, { shop_id: shop.id, action: 'whatsapp_queued', entity: 'booking', entity_id: b.id, detail: { template: shop.whatsapp_confirm_template || null, to: 'customer (opted-in)' } });
    }
    await audit(pool, { shop_id: shop.id, action: 'booking_created', entity: 'booking', entity_id: b.id, detail: { service_id, barber_id: barberId } });
    return res.status(201).json({ booking: b });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    // Exclusion-constraint race: same slot taken between check and insert.
    if (err.code === '23P01') return res.status(409).json({ error: 'That slot has just been taken — please pick another time' });
    return next(err);
  } finally {
    client.release();
  }
});

// POST /api/public/shops/:slug/bookings/:id/cancel — guest cancel (phone check).
router.post('/shops/:slug/bookings/:id/cancel', async (req, res, next) => {
  try {
    const { customer_phone } = req.body || {};
    const shop = await getShopBySlug(req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });
    const { rows } = await pool.query(
      'SELECT * FROM bookings WHERE id = $1 AND shop_id = $2',
      [req.params.id, shop.id]
    );
    const b = rows[0];
    if (!b) return res.status(404).json({ error: 'Booking not found' });
    if (normalisePhone(customer_phone) !== normalisePhone(b.customer_phone)) {
      return res.status(403).json({ error: 'Phone number does not match this booking' });
    }
    const check = canCancel(b.starts_at, new Date(), shop.cancellation_notice_hours ?? 4, false);
    if (!check.allowed) return res.status(400).json({ error: check.reason });
    await pool.query("UPDATE bookings SET status = 'cancelled' WHERE id = $1", [b.id]);
    await queueNotification(pool, { shop_id: shop.id, booking_id: b.id, channel: 'in_app', type: 'booking_cancelled', recipient: b.customer_phone, body: `Your booking at ${shop.name} on ${b.starts_at} was cancelled.` });
    return res.json({ ok: true });
  } catch (err) { return next(err); }
});

// GET /api/public/shops/:slug/reviews — public reviews (no customer data).
router.get('/shops/:slug/reviews', async (req, res, next) => {
  try {
    const shop = await getShopBySlug(req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });
    const { rows } = await pool.query(
      'SELECT rating, comment, created_at FROM reviews WHERE shop_id = $1 ORDER BY created_at DESC LIMIT 20',
      [shop.id]
    );
    return res.json({ reviews: rows });
  } catch (err) { return next(err); }
});

module.exports = router;
