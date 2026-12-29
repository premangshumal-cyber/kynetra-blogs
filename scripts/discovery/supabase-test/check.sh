#!/usr/bin/env bash
# Run from the checkout root, as an unprivileged user with PostgreSQL 17 + pgvector.
set -euo pipefail
test -f db/supabase-search-preview.sql
export FIXTURE_ROOT="$(mktemp -d)"
export FIXTURE_PORT="$(shuf -i 50000-59999 -n 1)"
cleanup() {
 if [ -e "$FIXTURE_ROOT/data/postmaster.pid" ]; then
  pg_ctl -D "$FIXTURE_ROOT/data" -m fast -w stop || return 1
 fi
 rm -rf -- "$FIXTURE_ROOT"
}
trap cleanup EXIT
initdb -D "$FIXTURE_ROOT/data" -U postgres -A trust --locale=C -E UTF8 > "$FIXTURE_ROOT/init.log"
pg_ctl -D "$FIXTURE_ROOT/data" -l "$FIXTURE_ROOT/server.log" -o "-h 127.0.0.1 -k '' -p $FIXTURE_PORT" -w start
node scripts/discovery/supabase-test/check.mjs
