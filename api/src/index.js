'use strict';
/**
 * Entry point: run idempotent migrations, then start the API.
 * Requires DATABASE_URL and JWT_SECRET. Fails fast with a clear message
 * if either is missing — never start with a default secret.
 */
const { createApp } = require('./app');
const { migrate } = require('./migrate');

const PORT = Number(process.env.PORT || 3001);

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set — see .env.example');
  process.exit(1);
}
if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set — set a long random value, never commit one');
  process.exit(1);
}

migrate()
  .then(() => {
    const app = createApp();
    app.listen(PORT, () => console.log(`[api] barber-shop-api listening on :${PORT}`));
  })
  .catch((err) => {
    console.error('[api] failed to start:', err.message);
    process.exit(1);
  });
