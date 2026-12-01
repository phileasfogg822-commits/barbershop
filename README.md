# Barber Shop — multi-shop platform (real app)

White-label, multi-tenant barber booking platform. A new shop starts **empty**
— no shop name, service, barber or login is hardcoded or seeded anywhere.
Each shop is a separate tenant (own services, barbers, bookings, customers);
inside a shop, owner / manager / barber / receptionist sub-accounts share
that shop's data with role permissions (a barber sees only their own bookings).

Source of truth: `../SPEC.md` (§1–§14). The demo artifact is untouched.

## Stack

- **api/** — Node.js + Express + Postgres 16. Migrations run on every boot
  and are idempotent (see `api/src/migrate.js`).
- **web/** — React + Vite + TypeScript + Tailwind. Mobile-friendly throughout.
- **n8n/** — WhatsApp response-only workflows (Cloud API only).
- Docker Compose: `web + api + postgres + n8n`.

Android is Phase 4 — not in this repo yet.

## Run locally

```bash
cp .env.example .env   # fill in JWT_SECRET + POSTGRES_PASSWORD
# Option A — Docker (needs Docker on the machine):
docker compose up --build

# Option B — local Postgres + npm:
#   createdb barbershop   (or set DATABASE_URL to your DB)
cd api && npm install && npm start        # :3001, runs migrations on boot
cd web && npm install && npm run dev      # :5173, proxies /api to :3001
```

## Env vars

| Var | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | e.g. `postgres://barber:…@localhost:5432/barbershop` |
| `JWT_SECRET` | yes | long random value; never commit one |
| `N8N_WEBHOOK_URL` | no | blank = WhatsApp off; bookings still work, notifications stay queued in-app |
| `GOOGLE_CLIENT_ID` | no | **DEFERRED** — leave blank. Real Google OAuth setup is a later step in the owner's Google account; no credentials are invented |
| `POSTGRES_PASSWORD`, `N8N_ENCRYPTION_KEY` | Docker only | see `.env.example` |

## Pages

`/` landing (hero, shop directory, how-it-works, owners, privacy) ·
`/shop/:slug` public shop page · `/book` booking flow · `/login` (customer
Google sign-in — deferred button; owner/staff sign-in) · `/my-bookings`
(guest cancel / export / erase) · `/dashboard` (calendar, bookings,
customers, services, barbers, settings, accounts, notifications) ·
`/privacy` · `/setup` FirstRunSetup (create a new shop + owner).

## The 9 required fields (SPEC §13)

1. Owner login — `users`, bcrypt hash, `GET /api/shop` exposes only
   `owner_password_set: bool`, never the hash.
2. Logo upload — `shops.logo_url`, stored file, served from own domain.
3. Shop email + legal name — privacy notice controller + contact.
4. Per-barber rota — `barber_rota`, `barber_breaks`, `barber_holidays`.
5. Service→barber assignment — `barber_services` many-to-many.
6. Booking rules — `deposit_amount_pence`, `deposit_note`,
   `cancellation_notice_hours` (default 4), `no_show_policy`; cancel blocked
   inside the window unless the owner overrides.
7. Barber photo — `barbers.photo_url`.
8. Social/Maps links — `instagram_url`, `facebook_url`, `google_maps_url`
   (https only, shown on landing only when filled).
9. WhatsApp setup — `whatsapp_reminder_hours`, `whatsapp_confirm_template`,
   `whatsapp_reminder_template`, `whatsapp_verification_status`.

## Booking + WhatsApp

Availability = shop hours ∩ barber rota − breaks − holidays − booked,
computed server-side; booking runs in a transaction with an overlap check
plus a Postgres exclusion constraint, so two bookings can never take the
same barber + slot. Statuses: booked → confirmed → in progress →
completed / cancelled / no-show.

WhatsApp is **Cloud API only, response-only** (SPEC §14 decision (c)).
A booking queues a confirmation + reminder (template names from shop
settings) only for customers who opted in, plus an in-app notice. Every
send is logged in `notifications` + `audit_log`. No broadcast, no
marketing template, no WebView.

## GDPR

Consent enforced server-side on booking; reminder opt-in is separate
(booking phone is NOT marketing consent). Privacy notice names the
controller (shop legal name) and the **actual** hosting location
**Kuala Lumpur, Malaysia** (NOT London) until a move really happens.
No trackers, no Google Fonts (system fonts only), HSTS + strict
same-origin CSP. Export: `GET /api/me/export`; erasure:
`DELETE /api/me/erase` (phone + booking reference). Retention default
24 months; no automated deletion in v1.

## Deploy notes

- Same VPS pattern as Madinah Cats / TableServe (`/opt/apps/barbershop`).
- Never `rsync --delete` into a folder holding VPS-only secrets;
  asset files `chmod 644`, directories `755`.
- Migrations are idempotent — safe to re-run on every boot/deploy.

## Testing checklist

Run `cd api && npm test` and `cd web && npm run build`, then:

- [ ] Landing renders; shop directory shows listed shops (empty on a fresh install).
- [ ] New shop via `/setup` starts blank (no services/barbers/bookings).
- [ ] Owner login works; wrong shop slug / wrong password rejected.
- [ ] Booking succeeds; double-booking the same barber + slot is rejected (409).
- [ ] Shop isolation: shop B cannot see shop A's bookings/customers (live test in `api/tests/isolation.test.js`).
- [ ] Google sign-in button is present and honestly reports DEFERRED (501).
- [ ] WhatsApp queued only for opted-in customers; with no `N8N_WEBHOOK_URL`, bookings still succeed and notifications stay queued.
- [ ] Cancel inside the notice window is blocked; owner override works.
- [ ] Export/erasure work with phone + booking reference; wrong phone is rejected.
