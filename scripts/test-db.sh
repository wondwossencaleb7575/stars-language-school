#!/usr/bin/env bash
# =============================================================================
# Stars Language School — database migration + authorization tests
#
# Creates a THROW-AWAY PostgreSQL cluster in a temporary directory, applies the
# Supabase stand-in (supabase/tests/00_supabase_stub.sql), every migration in
# supabase/migrations/ in order, then runs supabase/tests/rls_test.sql.
#
# It never connects to Supabase or any existing database: the cluster listens
# only on a Unix socket inside its own temporary directory and is deleted at exit.
#
# Requirements: PostgreSQL 15+ server binaries (initdb, pg_ctl, postgres, psql).
# Usage:  npm run test:db        (or: bash scripts/test-db.sh)
# =============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PG_BIN="${PG_BIN:-}"
if [[ -z "$PG_BIN" ]]; then
  if command -v pg_config >/dev/null 2>&1 && [[ -x "$(pg_config --bindir)/initdb" ]]; then
    PG_BIN="$(pg_config --bindir)"
  else
    PG_BIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -n 1 || true)"
  fi
fi
[[ -x "$PG_BIN/initdb" ]] || { echo "PostgreSQL server binaries not found. Set PG_BIN=/path/to/postgresql/bin" >&2; exit 2; }

WORK="$(mktemp -d)"
PORT="${TEST_PG_PORT:-54329}"
RUN_AS=()
if [[ "$(id -u)" == "0" ]]; then
  # initdb refuses to run as root: use the system "postgres" account
  chown postgres "$WORK"
  RUN_AS=(runuser -u postgres --)
fi

cleanup() {
  "${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

echo "==> Creating throw-away PostgreSQL cluster ($("$PG_BIN/postgres" --version))"
"${RUN_AS[@]}" "$PG_BIN/initdb" -D "$WORK/data" -U postgres -A trust --no-sync >/dev/null
"${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -l "$WORK/server.log" -w \
  -o "-k $WORK -p $PORT -c listen_addresses='' -c fsync=off" start >/dev/null

PSQL=("${RUN_AS[@]}" "$PG_BIN/psql" -X -q -h "$WORK" -p "$PORT" -U postgres -v ON_ERROR_STOP=1)
"${PSQL[@]}" -d postgres -c "create database stars_test" >/dev/null

run_sql() {
  echo "==> $1"
  # psql reads the file through stdin so the postgres account needs no access to the repo
  "${PSQL[@]}" -d stars_test --single-transaction -f - < "$ROOT/$1"
}

run_sql supabase/tests/00_supabase_stub.sql
for migration in "$ROOT"/supabase/migrations/*.sql; do
  run_sql "supabase/migrations/$(basename "$migration")"
done

echo "==> supabase/tests/rls_test.sql"
"${PSQL[@]}" -t -A -d stars_test -f - < "$ROOT/supabase/tests/rls_test.sql" 2>&1 \
  | sed -e 's/^psql:[^ ]* NOTICE:  /  /' -e 's/^NOTICE:  /  /' | grep -v '^$'
status="${PIPESTATUS[0]}"
if [[ "$status" != "0" ]]; then
  echo "Database tests FAILED" >&2
  exit "$status"
fi
