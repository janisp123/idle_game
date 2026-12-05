#!/usr/bin/env bash
# The official database entrypoint sources this only for an empty pilot volume.
[[ "${VIGIL_DB_PASSWORD:-}" =~ ^[a-f0-9]{48,128}$ && "${POSTGRES_DB:-}" == vigil_pilot ]] ||
  { echo "Missing generated pilot database-role password" >&2; exit 1; }
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v ON_ERROR_STOP=1 \
    -v "app_password=$VIGIL_DB_PASSWORD" <<'SQL'
CREATE ROLE vigil_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'app_password';
REVOKE ALL ON DATABASE vigil_pilot FROM PUBLIC;
GRANT CONNECT ON DATABASE vigil_pilot TO vigil_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
ALTER SCHEMA public OWNER TO vigil_app;
SQL
