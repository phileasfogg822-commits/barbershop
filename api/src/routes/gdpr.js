'use strict';
/**
 * GDPR: customer export + erasure, by phone + booking reference.
 * No account needed (guests book without one). The phone + a booking id
 * together prove ownership — a phone alone is not enough to export.
 * Erasure ANONYMISES bookings (name/phone → "Deleted customer") so the
 * shop's accounts stay reconcilable, and deletes the customer row's
 * identifying fields. Every erasure is written to audit_log.
 * Hosting location stated in the privacy notice is the ACTUAL location:
 * Kuala Lumpur, Malaysia (NOT London) until a move really happens.
 */
const express = require('express');
const { pool } = require('../db');
const { normalisePhone } = require('../tenant');
const { audit } = require('../notify');

const router = express.Router();

async function findCustomerBooking(shopSlug, phone, bookingId) {
  const shop = await pool.query('SELECT id FROM shops WHERE slug = $1', [shopSlug]);
  if (!shop.rows.length) return { error: 'Shop not found', status: 404 };
  const b = await pool.query(
    'SELECT * FROM bookings WHERE id = $1 AND shop_id = $2',
    [bookingId, shop.rows[0].id]
  );
  if (!b.rows.length) return { error: 'Booking not found', status: 404 };
  if (normalisePhone(b.rows[0].customer_phone) !== normalisePhone(phone)) {
    return { error: 'Phone number does not match this booking', status: 403 };
  }
  return { shop: shop.rows[0], booking: b.rows[0] };
}

// GET /api/me/export?shop=<slug>&phone=<phone>&booking_id=<id>
router.get('/me/export', async (req, res, next) => {
  try {
    const { shop, phone, booking_id } = req.query;
    if (!shop || !phone || !booking_id) {
      return res.status(400).json({ error: 'shop, phone and booking_id are required' });
    }
    const found = await findCustomerBooking(shop, phone, booking_id);
    if (found.error) return res.status(found.status).json({ error: found.error });
    const bookings = await pool.query(
      `SELECT b.id, b.starts_at, b.ends_at, b.status, b.customer_name, b.customer_phone,
              s.name AS service, br.name AS barber, b.created_at
       FROM bookings b JOIN services s ON s.id = b.service_id
       JOIN barbers br ON br.id = b.barber_id
       WHERE b.shop_id = $1 AND b.customer_phone = $2 ORDER BY b.starts_at DESC`,
      [found.shop.id, normalisePhone(phone)]
    );
    const customer = await pool.query(
      'SELECT name, phone, email, consent_given_at, reminder_opt_in, created_at FROM customers WHERE shop_id = $1 AND phone = $2',
      [found.shop.id, normalisePhone(phone)]
    );
    return res.json({
      exported_at: new Date().toISOString(),
      shop_slug: shop,
      customer: customer.rows[0] || null,
      bookings: bookings.rows,
    });
  } catch (err) { return next(err); }
});

// DELETE /api/me/erase?shop=<slug>&phone=<phone>&booking_id=<id>
router.delete('/me/erase', async (req, res, next) => {
  try {
    const { shop, phone, booking_id } = req.query;
    if (!shop || !phone || !booking_id) {
      return res.status(400).json({ error: 'shop, phone and booking_id are required' });
    }
    const found = await findCustomerBooking(shop, phone, booking_id);
    if (found.error) return res.status(found.status).json({ error: found.error });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE bookings SET customer_name = 'Deleted customer', customer_phone = 'erased',
           notes = NULL WHERE shop_id = $1 AND customer_phone = $2`,
        [found.shop.id, normalisePhone(phone)]
      );
      await client.query(
        `UPDATE customers SET name = 'Deleted customer', phone = 'erased-' || id::text,
           email = NULL, erased_at = now() WHERE shop_id = $1 AND phone = $2`,
        [found.shop.id, normalisePhone(phone)]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    await audit(pool, { shop_id: found.shop.id, action: 'gdpr_erasure', entity: 'customer', detail: { phone: 'withheld' } });
    return res.json({ ok: true, message: 'Your personal data for this shop has been erased. Past bookings are kept anonymously for the shop accounts.' });
  } catch (err) { return next(err); }
});

module.exports = router;
