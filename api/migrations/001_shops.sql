-- 001_shops.sql — shops table (white-label: NO shop data is seeded here).
-- A new install starts with ZERO shops; FirstRunSetup creates the first one.
-- Includes all SPEC §13 shop-level fields: logo, legal name + email,
-- booking rules, social/maps links, WhatsApp setup.
CREATE TABLE IF NOT EXISTS shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  legal_name TEXT,
  tagline TEXT,
  email TEXT,
  address TEXT,
  phone TEXT,
  whatsapp_number TEXT,
  brand_colour TEXT DEFAULT '#b45309',
  currency TEXT NOT NULL DEFAULT 'GBP',
  logo_url TEXT,
  opening_hours JSONB NOT NULL DEFAULT '{}'::jsonb,
  slot_length_min INT NOT NULL DEFAULT 15,
  is_listed BOOLEAN NOT NULL DEFAULT TRUE,
  -- §13.6 booking rules
  deposit_amount_pence INT NOT NULL DEFAULT 0,
  deposit_note TEXT,
  cancellation_notice_hours INT NOT NULL DEFAULT 4,
  no_show_policy TEXT,
  -- §13.8 social / maps links (https only, validated in the API)
  instagram_url TEXT,
  facebook_url TEXT,
  google_maps_url TEXT,
  -- §13.9 WhatsApp setup (Cloud API only; response-only, no marketing)
  whatsapp_reminder_hours INT[] NOT NULL DEFAULT ARRAY[24, 2],
  whatsapp_confirm_template TEXT,
  whatsapp_reminder_template TEXT,
  whatsapp_verification_status TEXT NOT NULL DEFAULT 'not_started'
    CHECK (whatsapp_verification_status IN ('not_started', 'pending', 'verified')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Backfill columns for installs that ran an earlier 001 (idempotent).
ALTER TABLE shops ADD COLUMN IF NOT EXISTS legal_name TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS deposit_amount_pence INT NOT NULL DEFAULT 0;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS deposit_note TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS cancellation_notice_hours INT NOT NULL DEFAULT 4;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS no_show_policy TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS instagram_url TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS facebook_url TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS google_maps_url TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS whatsapp_reminder_hours INT[] NOT NULL DEFAULT ARRAY[24, 2];
ALTER TABLE shops ADD COLUMN IF NOT EXISTS whatsapp_confirm_template TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS whatsapp_reminder_template TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS whatsapp_verification_status TEXT NOT NULL DEFAULT 'not_started';
ALTER TABLE shops ADD COLUMN IF NOT EXISTS is_listed BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_shops_slug ON shops (slug);
CREATE INDEX IF NOT EXISTS idx_shops_listed ON shops (is_listed) WHERE is_listed;
