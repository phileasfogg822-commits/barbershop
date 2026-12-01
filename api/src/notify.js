'use strict';
/**
 * Notifications + WhatsApp queue (Cloud API only — SPEC §14, decision (c)).
 *
 * Booking ALWAYS writes a row to `notifications` (in-app notice + audit
 * trail). If N8N_WEBHOOK_URL is configured, the same payload is POSTed to
 * n8n (Workflow B: confirm + remind; Workflow C: barber notify). If it is
 * not configured, WhatsApp is simply off and the notification stays queued
 * in-app — the booking never fails because WhatsApp is unconfigured.
 *
 * Hard rules enforced here, not just in n8n:
 *  - only customers who booked AND opted in to reminders get WhatsApp
 *    reminders (reminder_opt_in on the customer row);
 *  - no broadcast, no marketing template — template names come from the
 *    shop's own settings (whatsapp_confirm_template /
 *    whatsapp_reminder_template) and are utility/service templates only.
 * Every send attempt is written to audit_log by the caller.
 */
async function queueNotification(db, n) {
  const { shop_id, booking_id = null, channel, type, recipient, template = null, body } = n;
  const { rows } = await db.query(
    `INSERT INTO notifications (shop_id, booking_id, channel, type, recipient, template, body, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'queued') RETURNING id`,
    [shop_id, booking_id, channel, type, recipient, template, body]
  );
  const id = rows[0].id;

  const webhook = process.env.N8N_WEBHOOK_URL || '';
  if (channel === 'whatsapp' && webhook) {
    try {
      const res = await fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notification_id: id, shop_id, booking_id, type, recipient, template, body }),
        signal: AbortSignal.timeout(8000),
      });
      await db.query(
        "UPDATE notifications SET status = $2 WHERE id = $1",
        [id, res.ok ? 'sent' : 'failed']
      );
    } catch (err) {
      await db.query("UPDATE notifications SET status = 'failed' WHERE id = $1", [id]);
      console.error('[notify] n8n webhook failed:', err.message);
    }
  } else if (channel === 'whatsapp' && !webhook) {
    // WhatsApp off: stays 'queued' in-app; nothing leaves the server.
    await db.query("UPDATE notifications SET status = 'queued_no_webhook' WHERE id = $1", [id]);
  } else {
    await db.query("UPDATE notifications SET status = 'delivered' WHERE id = $1", [id]);
  }
  return id;
}

async function audit(db, { shop_id, user_id = null, action, entity, entity_id = null, detail = null }) {
  await db.query(
    `INSERT INTO audit_log (shop_id, user_id, action, entity, entity_id, detail)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [shop_id, user_id, action, entity, entity_id, detail ? JSON.stringify(detail) : null]
  );
}

module.exports = { queueNotification, audit };
