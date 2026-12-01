-- Runs once on first postgres init (docker-entrypoint-initdb.d).
-- n8n uses its own Postgres DB on the shared postgres service (SPEC §5.2).
SELECT 'CREATE DATABASE n8n'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'n8n')\gexec
