-- Per-service database roles for the shared production Postgres (go-live item 1.1).
--
--   mcp_prod  the /markets MCP box. Owns schema `prod` (its migrator creates tables there at boot).
--   eve_app   this app on Vercel. DML on schema `eve` + exactly the `prod` tables the app touches.
--   doadmin   (the cluster admin, runs this file) keeps owning `eve`/`drizzle`, runs our migrations,
--             and is made a member of mcp_prod so it can still administer `prod`.
--
-- Idempotent. Run as doadmin with psql (PG ≥ 16 client; inside a postgres:18 container works):
--   psql "<doadmin direct url>" -v ON_ERROR_STOP=1 \
--        -v mcp_pw="$MCP_DB_PASSWORD" -v app_pw="$APP_DB_PASSWORD" -f scripts/db-roles.sql
--
-- Coupling this file encodes (keep in sync when either side changes):
--   * app → prod: users (insert on first login), otps (issue/verify/delete), broker_connections
--     (Login with Kite upserts), watchers (list/pause/resume), watcher_fires (read for the UI/mail; the notification worker
--     sets `emailed` after delivering an alert).
--   * prod → eve: triggers from drizzle/0003 on prod.watchers / prod.watcher_fires run AS THE
--     WRITING ROLE (not SECURITY DEFINER) and insert into eve.watcher_observations and
--     eve.notification_jobs after reading eve.notification_control. The MCP also reads
--     eve.notification_control directly (notifications.py).
--   * A new eve table that a trigger or the MCP must write needs a grant here; a new prod table the
--     app must touch needs a grant here too (no default privileges cross the boundary on purpose).

\set ON_ERROR_STOP on
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mcp_prod') THEN CREATE ROLE mcp_prod LOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eve_app')  THEN CREATE ROLE eve_app  LOGIN; END IF;
END $$;

ALTER ROLE mcp_prod PASSWORD :'mcp_pw';
ALTER ROLE eve_app  PASSWORD :'app_pw';

-- search_path lives on the role, not in the URL: PgBouncer (DO connection pools) rejects the
-- `options=-csearch_path=…` startup parameter. Unqualified names (prod tables, the trigger bodies,
-- the FKs in drizzle/0000) resolve through it.
ALTER ROLE mcp_prod SET search_path = prod;
ALTER ROLE eve_app  SET search_path = prod;

-- Connection budget on the 25-connection cluster: MCP pool max 8, app pool (PgBouncer) ≤ 10 +
-- notification worker 2 direct; nse_ingest 3 + nse_ro 4 (slash-api, schema nse, 2026-12-09); the rest stays free for doadmin/ops.
ALTER ROLE mcp_prod CONNECTION LIMIT 10;
ALTER ROLE eve_app  CONNECTION LIMIT 10;

-- doadmin must be a member of mcp_prod to hand objects to it and to keep administering `prod`.
GRANT mcp_prod TO CURRENT_USER;

-- ── schema prod → mcp_prod ─────────────────────────────────────────────────────────────────────
ALTER SCHEMA prod OWNER TO mcp_prod;
DO $$
DECLARE r record;
BEGIN
  -- ALTER TABLE … OWNER also moves the sequences OWNED BY the table and the table's triggers.
  FOR r IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'prod' AND c.relkind IN ('r', 'p', 'v', 'm') LOOP
    EXECUTE format('ALTER TABLE prod.%I OWNER TO mcp_prod', r.relname);
  END LOOP;
  FOR r IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'prod' AND c.relkind = 'S'
             AND pg_get_userbyid(c.relowner) <> 'mcp_prod' LOOP
    EXECUTE format('ALTER SEQUENCE prod.%I OWNER TO mcp_prod', r.relname);
  END LOOP;
  FOR r IN SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'prod' LOOP
    EXECUTE format('ALTER ROUTINE %s OWNER TO mcp_prod', r.sig);
  END LOOP;
END $$;

-- ── eve_app ────────────────────────────────────────────────────────────────────────────────────
GRANT USAGE ON SCHEMA eve, prod TO eve_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA eve TO eve_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA eve TO eve_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA eve
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO eve_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA eve
  GRANT USAGE, SELECT ON SEQUENCES TO eve_app;

GRANT SELECT, INSERT, UPDATE         ON prod.users              TO eve_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON prod.otps               TO eve_app;
GRANT USAGE, SELECT                  ON SEQUENCE prod.otps_id_seq TO eve_app;
GRANT SELECT, INSERT, UPDATE         ON prod.broker_connections TO eve_app;
GRANT SELECT, UPDATE                 ON prod.watchers           TO eve_app;
GRANT SELECT                         ON prod.watcher_fires      TO eve_app;
GRANT UPDATE (emailed)               ON prod.watcher_fires      TO eve_app;  -- worker marks an alert mailed

-- ── mcp_prod → the eve objects its writes reach (triggers) or it reads ──────────────────────────
GRANT USAGE ON SCHEMA eve TO mcp_prod;
GRANT SELECT          ON eve.notification_control  TO mcp_prod;
GRANT SELECT, INSERT  ON eve.notification_jobs     TO mcp_prod;
GRANT SELECT, INSERT  ON eve.watcher_observations  TO mcp_prod;
GRANT USAGE, SELECT   ON SEQUENCE eve.watcher_observations_id_seq TO mcp_prod;

COMMIT;

-- Summary for the operator.
SELECT n.nspname AS schema, pg_get_userbyid(n.nspowner) AS owner
  FROM pg_namespace n WHERE n.nspname IN ('prod', 'eve', 'drizzle') ORDER BY 1;
SELECT r.rolname, r.rolconnlimit, array_to_string(r.rolconfig, ',') AS settings
  FROM pg_roles r WHERE r.rolname IN ('mcp_prod', 'eve_app') ORDER BY 1;
