-- 004_rota.sql — per-barber rota, breaks, holidays (SPEC §13.4).
-- Availability = shop hours ∩ rota − breaks − holidays − booked.
-- No rota rows for a barber = shop hours (backwards compatible).
CREATE TABLE IF NOT EXISTS barber_rota (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  barber_id UUID NOT NULL REFERENCES barbers (id) ON DELETE CASCADE,
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0 = Sunday
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_day_off BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (barber_id, day_of_week)
);
CREATE INDEX IF NOT EXISTS idx_rota_shop_barber ON barber_rota (shop_id, barber_id);

CREATE TABLE IF NOT EXISTS barber_breaks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  barber_id UUID NOT NULL REFERENCES barbers (id) ON DELETE CASCADE,
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_breaks_shop_barber ON barber_breaks (shop_id, barber_id);

CREATE TABLE IF NOT EXISTS barber_holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  barber_id UUID NOT NULL REFERENCES barbers (id) ON DELETE CASCADE,
  date_from DATE NOT NULL,
  date_to DATE NOT NULL,
  reason TEXT,
  CHECK (date_to >= date_from)
);
CREATE INDEX IF NOT EXISTS idx_holidays_shop_barber ON barber_holidays (shop_id, barber_id);
