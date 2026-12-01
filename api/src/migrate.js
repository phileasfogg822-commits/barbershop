'use strict';
/**
 * Idempotent migrations.
 *
 * EVERY migration file runs on EVERY boot (see Lubric migrate.js lesson):
 * each file must be safe to re-run — CREATE TABLE IF NOT EXISTS,
 * ALTER TABLE ... ADD COLUMN IF NOT EXISTS, INSERT ... ON CONFLICT DO NOTHING,
 * CREATE UNIQUE INDEX IF NOT EXISTS. Never put a bare UPDATE/INSERT that
 * would duplicate or clobber rows on a second run.
 *
 * No seed data lives here: a fresh install starts with ZERO shops.
 */
const fs = require('fs');
const path = require('path');
const { pool } = require('./db');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');

async function migrate() {
  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    // One transaction per file so a partial file never half-applies.
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('COMMIT');
      console.log(`[migrate] applied ${file}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`migration ${file} failed: ${err.message}`);
    } finally {
      client.release();
    }
  }
}

if (require.main === module) {
  migrate()
    .then(() => { console.log('[migrate] done'); return pool.end(); })
    .catch((err) => { console.error(err.message); process.exit(1); });
}

module.exports = { migrate };
