#!/usr/bin/env bash
# Applies the migrations to a throwaway local Postgres (with stand-ins for Supabase's auth and
# storage schemas) and runs the access-control scenarios. Usage: PGURL=postgres://... scripts/test-db.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${PGURL:?set PGURL to an EMPTY local Postgres database}"
psql "$PGURL" -X -q -v ON_ERROR_STOP=1 -f supabase/tests/supabase_stub.sql
for f in supabase/migrations/*.sql; do psql "$PGURL" -X -q -v ON_ERROR_STOP=1 -f "$f"; done
psql "$PGURL" -X -f supabase/tests/access_test.sql
