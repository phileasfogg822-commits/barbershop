-- 002_users.sql — staff accounts under one shop (SPEC §13.1).
-- Owner is created in FirstRunSetup. Roles: owner / manager / barber /
-- receptionist. A barber user links to a barbers row (barber_id) so the
-- "barber sees only own bookings" rule can be enforced server-side.
-- password_hash is bcrypt — never plain, never SHA-256 alone.
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'barber', 'receptionist')),
  barber_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (shop_id, email)
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS barber_id UUID;
CREATE INDEX IF NOT EXISTS idx_users_shop ON users (shop_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
