-- 006_notifications_audit.sql — notification queue + audit log.
-- Every WhatsApp send is logged here (to, template, booking id, time)
-- for the GDPR audit trail (SPEC §5.2). In-app notices are rows with
-- channel='in_app'.
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  booking_id UUID REFERENCES bookings (id) ON DELETE SET NULL,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'in_app', 'email')),
  type TEXT NOT NULL, -- booking_created, booking_confirmed, reminder, booking_cancelled, barber_notify
  recipient TEXT NOT NULL,
  template TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'queued_no_webhook', 'sent', 'delivered', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notifications_shop ON notifications (shop_id);
CREATE INDEX IF NOT EXISTS idx_notifications_booking ON notifications (booking_id);

CREATE TABLE IF NOT EXISTS audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  user_id UUID REFERENCES users (id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id UUID,
  detail JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_shop ON audit_log (shop_id, created_at DESC);
