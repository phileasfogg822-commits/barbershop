-- 003_services_barbers.sql — services, barbers, service→barber assignment.
-- §13.5 barber_services is many-to-many: a barber only appears in
-- availability for ticked services. No rows = all barbers do all services.
-- §13.7 barbers.photo_url (stored file, served from own domain).
CREATE TABLE IF NOT EXISTS services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  price_pence INT NOT NULL CHECK (price_pence >= 0),
  duration_min INT NOT NULL CHECK (duration_min > 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_services_shop ON services (shop_id);

CREATE TABLE IF NOT EXISTS barbers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT,
  bio TEXT,
  photo_url TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_barbers_shop ON barbers (shop_id);

CREATE TABLE IF NOT EXISTS barber_services (
  barber_id UUID NOT NULL REFERENCES barbers (id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES services (id) ON DELETE CASCADE,
  PRIMARY KEY (barber_id, service_id)
);
CREATE INDEX IF NOT EXISTS idx_barber_services_service ON barber_services (service_id);
