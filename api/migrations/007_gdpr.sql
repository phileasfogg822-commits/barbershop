-- 007_gdpr.sql — GDPR support columns.
-- Export/erasure are API endpoints (routes/gdpr.js): export returns the
-- customer's bookings + consent record; erasure ANONYMISES (never hard
-- deletes bookings, so the shop's accounts stay reconcilable) and deletes
-- the customer row's identifying fields. Retention is recorded in settings
-- (shops.retention_months); no automated deletion runs in v1 — manual sweep
-- + audit log entry until automation lands (SPEC §4).
ALTER TABLE shops ADD COLUMN IF NOT EXISTS retention_months INT NOT NULL DEFAULT 24;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS privacy_contact_email TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS erased_at TIMESTAMPTZ;
-- NOTE: no seed rows, no UPDATEs. A fresh install has zero customers.
