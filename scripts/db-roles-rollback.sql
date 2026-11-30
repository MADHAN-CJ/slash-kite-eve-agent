-- Undo scripts/db-roles.sql: everything back to doadmin, then drop the two service roles.
-- Run as doadmin ONLY after both services are pointed back at doadmin (MCP box .env + Vercel env):
--   psql "<doadmin direct url>" -v ON_ERROR_STOP=1 -f scripts/db-roles-rollback.sql
\set ON_ERROR_STOP on
BEGIN;
GRANT mcp_prod, eve_app TO CURRENT_USER;  -- DROP OWNED needs the privileges of each role
ALTER SCHEMA prod OWNER TO CURRENT_USER;
REASSIGN OWNED BY mcp_prod TO CURRENT_USER;
DROP OWNED BY mcp_prod;
DROP OWNED BY eve_app;
DROP ROLE mcp_prod;
DROP ROLE eve_app;
COMMIT;
