-- 005_bookings_customers.sql — customers + bookings.
-- Consent is enforced server-side (bookings.consent_given_at is NOT NULL
-- in the API layer; the column is nullable here only so the migration is
-- re-runnable on legacy rows). reminder_opt_in is SEPARATE from booking
-- consent: the booking phone is NOT marketing consent (SPEC §4).
-- No double-booking: bookings for one barber may never overlap. Enforced
-- by (a) the transactional overlap check in the API and (b) this exclusion
-- constraint, which makes an overlap impossible even under race conditions.
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  consent_given_at TIMESTAMPTZ,
  reminder_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  google_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (shop_id, phone)
);
CREATE INDEX IF NOT EXISTS idx_customers_shop_phone ON customers (shop_id, phone);

CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers (id) ON DELETE SET NULL,
  service_id UUID NOT NULL REFERENCES services (id),
  barber_id UUID NOT NULL REFERENCES barbers (id),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  consent_given_at TIMESTAMPTZ,
  reminder_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'booked'
    CHECK (status IN ('booked', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show')),
  deposit_amount_pence INT NOT NULL DEFAULT 0,
  deposit_paid BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS idx_bookings_shop ON bookings (shop_id);
CREATE INDEX IF NOT EXISTS idx_bookings_barber_time ON bookings (barber_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_bookings_shop_time ON bookings (shop_id, starts_at);

-- Overlap guard: two bookings for the same barber can never share a time
-- range. Requires btree_gist (ships with Postgres; create if available).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'btree_gist') THEN
    CREATE EXTENSION IF NOT EXISTS btree_gist;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_no_overlap'
  ) THEN
    ALTER TABLE bookings ADD CONSTRAINT bookings_no_overlap
      EXCLUDE USING gist (
        barber_id WITH =,
        tstzrange(starts_at, ends_at) WITH &&
      ) WHERE (status NOT IN ('cancelled', 'no_show'));
  END IF;
END $$;
