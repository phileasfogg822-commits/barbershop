# n8n — WhatsApp response-only

Self-hosted n8n (Docker, same VPS as the API). The API posts booking events
to n8n; n8n sends WhatsApp messages through the **Meta WhatsApp Business
Cloud API only** (SPEC §14, decision (c) — no WebView inbox, no wa.me-only
test mode, never scrape or automate WhatsApp Web).

## Workflows in `workflows/whatsapp-response-only.json`

- **Workflow A — Inbound reply:** `POST /webhook/barber-whatsapp-inbound`
  (WhatsApp Trigger). Looks up the customer by phone, replies with free
  slots / confirm / reschedule / cancel. Keyword `human` / `call me` →
  handover reply to the customer and a barber notify — the bot stops.
- **Workflow B — Booking confirm + remind:** `POST /webhook/barber-whatsapp`
  from the API on booking create. Sends the shop's approved **utility**
  template (confirm now; reminder at the shop's `whatsapp_reminder_hours`).
  Only fires for customers who booked **and** opted in to reminders — the
  API enforces this before it ever calls n8n.
- **Workflow C — Barber notify:** same booking webhook with
  `type=barber_notify` — WhatsApp + dashboard notice to the barber/owner
  on new booking / cancel.

## Hard rules (enforced in the workflow AND in the API)

- NO broadcast node, NO list import, NO marketing template.
- NO message outside the 24h service window except approved utility templates.
- Every send is logged by the API (`notifications` + `audit_log`: to,
  template, booking id, time).

## Pricing (Meta rate card, 1 Oct 2026)

Cloud API has no Meta subscription fee — pay per delivered message.
UK: utility/service £0.0159, marketing £0.0458. Service replies free for
the first 1,000 per number per month, then £0.0159 each; utility templates
are charged from the first message, even inside the 24h window. Messages
customers send are never charged.

## Setup

1. In n8n: **Import** `workflows/whatsapp-response-only.json`.
2. Create a **WhatsApp Business Cloud API** credential (Meta developer
   account + verified business number) and attach it to the two WhatsApp
   nodes. Set the env var `WHATSAPP_PHONE_NUMBER_ID`.
3. Set the template names the shop uses in the dashboard
   (Settings → WhatsApp) — they must match Meta-approved **utility**
   templates, e.g. `barber_booking_confirm`, `barber_booking_reminder`.
4. Activate the workflow, copy the production webhook URL for
   `Webhook: booking event`, and put it in the API env as
   `N8N_WEBHOOK_URL`. While it is blank, WhatsApp is off and bookings
   still work — notifications stay queued in-app.
5. Back up the n8n encryption key (`N8N_ENCRYPTION_KEY`) separately from
   the database — without it, stored credentials cannot be restored.
