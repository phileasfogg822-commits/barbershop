'use strict';
/**
 * Database pool. DATABASE_URL is the only credential — never hardcode one.
 * Example: postgres://barber:barber@localhost:5432/barbershop
 */
const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL || '';
const pool = new Pool(connectionString ? { connectionString } : undefined);

pool.on('error', (err) => {
  // Never crash the process on an idle-client error; log and continue.
  console.error('[db] idle client error:', err.message);
});

module.exports = { pool };
