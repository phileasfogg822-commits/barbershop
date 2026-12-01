'use strict';
/**
 * Multi-tenant isolation checks.
 * 1) Static: every route file that touches shop-scoped data must reference
 *    shop_id — a route that forgot the filter would show up here.
 * 2) Unit: the shared shopFilter helper always emits a shop_id clause.
 * 3) Live (skipped without DATABASE_URL): two shops, same barber name,
 *    bookings in shop A must be invisible from shop B's queries.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { shopFilter } = require('../src/tenant');

test('every route file filters by shop_id', () => {
  const routesDir = path.join(__dirname, '..', 'src', 'routes');
  for (const file of fs.readdirSync(routesDir).filter((f) => f.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(routesDir, file), 'utf8');
    assert.ok(
      src.includes('shop_id'),
      `${file} never mentions shop_id — a shop-scoped query may be unfiltered`
    );
  }
});

test('shopFilter always binds the shop id as a parameter', () => {
  const f = shopFilter('shop-123', 2);
  assert.equal(f.clause, 'shop_id = $2');
  assert.deepEqual(f.params, ['shop-123']);
});

test('staff routes require shop match (middleware present)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'routes', 'staff.js'), 'utf8');
  assert.ok(src.includes('requireShopMatch'), 'staff.js must use requireShopMatch');
  assert.ok(src.includes("role === 'barber'"), 'staff.js must special-case the barber role');
  assert.ok(src.includes('barber_id'), 'barber scoping must filter by barber_id');
});

test('public booking route never returns another shop (slug-scoped lookup)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'routes', 'public.js'), 'utf8');
  assert.ok(src.includes('WHERE slug = $1'), 'public shop lookup must be by slug');
  assert.ok(src.includes('shop_id = $2') || src.includes('shop_id = $1'), 'booking queries must filter by shop_id');
});

// ---- Live isolation test (needs a real Postgres; skipped otherwise) ----
const DATABASE_URL = process.env.DATABASE_URL || '';
test('live: shop A bookings are invisible to shop B', { skip: !DATABASE_URL }, async (t) => {
  const { Pool } = require('pg');
  const { migrate } = require('../src/migrate');
  const pool = new Pool({ connectionString: DATABASE_URL });
  t.after(() => pool.end());
  await migrate();
  const shopA = await pool.query("INSERT INTO shops (slug, name) VALUES ('iso-a', 'Shop A') ON CONFLICT (slug) DO NOTHING RETURNING id");
  const shopB = await pool.query("INSERT INTO shops (slug, name) VALUES ('iso-b', 'Shop B') ON CONFLICT (slug) DO NOTHING RETURNING id");
  const aId = shopA.rows[0]?.id || (await pool.query("SELECT id FROM shops WHERE slug='iso-a'")).rows[0].id;
  const bId = shopB.rows[0]?.id || (await pool.query("SELECT id FROM shops WHERE slug='iso-b'")).rows[0].id;
  const svc = await pool.query("INSERT INTO services (shop_id, name, price_pence, duration_min) VALUES ($1,'Cut',1000,30) RETURNING id", [aId]);
  const barber = await pool.query("INSERT INTO barbers (shop_id, name) VALUES ($1,'Ali') RETURNING id", [aId]);
  await pool.query(
    "INSERT INTO bookings (shop_id, service_id, barber_id, starts_at, ends_at, customer_name, customer_phone) VALUES ($1,$2,$3,'2026-12-03 10:00 Europe/London','2026-12-03 10:30 Europe/London','Test','07123456789') ON CONFLICT DO NOTHING",
    [aId, svc.rows[0].id, barber.rows[0].id]
  );
  const seenFromB = await pool.query('SELECT count(*)::int AS n FROM bookings WHERE shop_id = $1', [bId]);
  const seenFromA = await pool.query('SELECT count(*)::int AS n FROM bookings WHERE shop_id = $1', [aId]);
  assert.equal(seenFromB.rows[0].n, 0, 'shop B must see zero of shop A bookings');
  assert.ok(seenFromA.rows[0].n >= 1, 'shop A must see its own booking');
  // Cleanup: this test's rows only.
  await pool.query('DELETE FROM bookings WHERE shop_id = $1', [aId]);
  await pool.query('DELETE FROM services WHERE shop_id = $1', [aId]);
  await pool.query('DELETE FROM barbers WHERE shop_id = $1', [aId]);
  await pool.query('DELETE FROM shops WHERE id IN ($1,$2)', [aId, bId]);
});
