#!/usr/bin/env bash
# =============================================================================
# Stars Language School — set up and check HOSTED Supabase projects
# (staging, production) from this repository. Runbook: docs/GO_LIVE_RUNBOOK.md
#
#   npm run hosted -- doctor  <env>   local checks only (config, environment file, CLI)
#   npm run hosted -- plan    <env>   READ-ONLY: pending migrations + auth config diff
#   npm run hosted -- apply   <env>   apply migrations, then auth config (asks first)
#   npm run hosted -- verify  <env>   READ-ONLY: security checks against the live project
#   npm run hosted -- drift   <env>   READ-ONLY: changes made outside migrations (e.g. dashboard)
#   npm run hosted -- env     <env>   print the website's environment variables (no secrets)
#   npm run hosted -- rehearse        run the apply path against a FRESH LOCAL stack
#
# <env> is a file in supabase/environments/ (staging, production) holding the
# project ref and the website address. Credentials are never stored by this
# script: log in once with `npx supabase@<version> login`, or export
# SUPABASE_ACCESS_TOKEN in the shell for one session.
#
# Safety: `apply` refuses uncommitted migration/config/template changes, asks
# you to type the project ref, and the Supabase CLI then shows the exact
# changes and asks again (default: no). Nothing here deletes hosted data.
# =============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CLI_VERSION="3.5.0" # pinned: commands and flags below are written for this version
ENV_DIR="$ROOT/supabase/environments"

supabase() { npx --yes "supabase@${CLI_VERSION}" --workdir "$ROOT" "$@"; }

die() { echo "✗ $*" >&2; exit 1; }
step() { echo; echo "==> $*"; }

# Reads KEY=VALUE lines without executing the file.
conf_value() {
  local file="$1" key="$2"
  sed -n -E "s/^${key}=[\"']?([^\"'#]*)[\"']?[[:space:]]*(#.*)?$/\1/p" "$file" | tail -n 1 | sed -E 's/[[:space:]]+$//'
}

load_environment() {
  ENV_NAME="${1:-}"
  [[ -n "$ENV_NAME" ]] || die "Name the environment, e.g. staging (files in supabase/environments/)."
  [[ "$ENV_NAME" =~ ^[a-z][a-z0-9-]{1,30}$ ]] || die "Invalid environment name: $ENV_NAME"
  local file="$ENV_DIR/$ENV_NAME.conf"
  [[ -f "$file" ]] || die "No file supabase/environments/$ENV_NAME.conf"
  PROJECT_REF="$(conf_value "$file" PROJECT_REF)"
  SITE_URL="$(conf_value "$file" SITE_URL)"
  [[ "$PROJECT_REF" =~ ^[a-z]{20}$ ]] ||
    die "PROJECT_REF in supabase/environments/$ENV_NAME.conf must be the 20-letter project ref (https://<ref>.supabase.co)."
  [[ "$SITE_URL" =~ ^https://[A-Za-z0-9.-]+(:[0-9]+)?(/[A-Za-z0-9._~/-]*[A-Za-z0-9._~-])?$ ]] ||
    die "SITE_URL in supabase/environments/$ENV_NAME.conf must be an https:// address without a trailing slash."
  SUPABASE_URL="https://${PROJECT_REF}.supabase.co"
  export SUPABASE_AUTH_SITE_URL="$SITE_URL" # read by env() in supabase/config.jsonc
  # Database commands reach the project through the CLI login by default. On networks without
  # IPv6 the CLI may ask for the project's IPv4 "Session pooler" connection string instead:
  # export it as SUPABASE_DB_URL in the shell for that session only (it holds the password).
  DB_TARGET="$PROJECT_REF"
  DB_TARGET_LABEL="project $PROJECT_REF (CLI login)"
  if [[ -n "${SUPABASE_DB_URL:-}" ]]; then
    [[ "$SUPABASE_DB_URL" == postgres*://*"$PROJECT_REF"* ]] ||
      die "SUPABASE_DB_URL does not belong to project $PROJECT_REF. Nothing was run."
    DB_TARGET="$SUPABASE_DB_URL"
    DB_TARGET_LABEL="$(sed -E 's#^[a-z]+://[^@]*@([^/?]+).*#\1#' <<<"$SUPABASE_DB_URL") (SUPABASE_DB_URL)"
  fi
}

require_tools() {
  command -v node >/dev/null || die "Node.js is required."
  command -v npx >/dev/null || die "npx is required."
}

require_clean_tree() {
  [[ "${ALLOW_UNCOMMITTED:-}" == "1" ]] && return
  if command -v git >/dev/null && git -C "$ROOT" rev-parse --git-dir >/dev/null 2>&1; then
    local dirty
    dirty="$(git -C "$ROOT" status --porcelain -- supabase/migrations supabase/config.jsonc supabase/templates)"
    [[ -z "$dirty" ]] || die "Uncommitted changes in supabase/ (migrations, config or templates). Commit and review them first:
$dirty"
  fi
}

require_login() {
  supabase whoami >/dev/null 2>&1 ||
    die "Not logged in to Supabase. Run: npx supabase@${CLI_VERSION} login  (or export SUPABASE_ACCESS_TOKEN for this shell)"
}

login_hint() {
  if [[ -z "${SUPABASE_ACCESS_TOKEN:-}" ]]; then
    echo "  (Uses your Supabase CLI login. If a command reports that you are not logged in, run:"
    echo "   npx supabase@${CLI_VERSION} login)"
  fi
}

publishable_key() {
  if [[ -n "${SUPABASE_PUBLISHABLE_KEY:-}" ]]; then echo "$SUPABASE_PUBLISHABLE_KEY"; return; fi
  supabase whoami >/dev/null 2>&1 || return 0
  # The publishable key is public by design (it ships in the website). Secret keys are never requested.
  supabase projects api-keys --remote="$PROJECT_REF" --output-format json 2>/dev/null |
    grep -o -E 'sb_publishable_[A-Za-z0-9_-]+' | head -n 1 || true
}

schema_drift() {
  # $1: --remote target. Builds a shadow database from supabase/migrations (needs Docker) and
  # compares it with the target. Read-only. Prints SQL for anything that differs.
  local out err
  out="$(mktemp)"; err="$(mktemp)"
  if ! supabase db diff --remote="$1" --schema public,private --output-format text > "$out" 2> "$err"; then
    cat "$err" >&2; rm -f "$out" "$err"; die "Schema comparison failed (is Docker running?)."
  fi
  if grep -q '[^[:space:]]' "$out"; then
    echo "✗ The database differs from supabase/migrations. Changes made outside migrations:"
    cat "$out"
    echo "Turn wanted changes into a migration; undo unwanted ones. Do not edit applied migrations."
    rm -f "$out" "$err"
    return 2
  fi
  echo "✓ The database schema matches supabase/migrations (schemas public and private)."
  rm -f "$out" "$err"
}

cmd="${1:-help}"
shift || true

case "$cmd" in
  doctor)
    require_tools
    load_environment "${1:-}"
    step "Environment: $ENV_NAME → project $PROJECT_REF ($SUPABASE_URL), website $SITE_URL"
    step "Supabase CLI ${CLI_VERSION}"
    supabase --version
    step "Validating supabase/config.jsonc"
    supabase config validate --resolve-env
    step "Migrations in this repository"
    ls -1 "$ROOT/supabase/migrations"
    step "Login"
    if [[ -n "${SUPABASE_ACCESS_TOKEN:-}" ]]; then echo "  SUPABASE_ACCESS_TOKEN is set in this shell."; else login_hint; fi
    echo
    echo "✓ Local checks passed. Next: npm run hosted -- plan $ENV_NAME"
    ;;

  plan)
    require_tools
    load_environment "${1:-}"
    # Read-only. SUPABASE_YES is removed so nothing can be approved implicitly.
    unset SUPABASE_YES
    require_login
    step "Target: $ENV_NAME → $PROJECT_REF · database via $DB_TARGET_LABEL"
    step "Migration history (local files vs. the project)"
    supabase migration list --remote="$DB_TARGET"
    step "Migrations that apply would run (dry run, nothing is changed)"
    supabase db push --remote="$DB_TARGET" --dry-run
    step "Auth and API settings that apply would change (read-only diff)"
    supabase config diff --remote="$PROJECT_REF"
    echo
    echo "Review the above. To make these changes: npm run hosted -- apply $ENV_NAME"
    ;;

  apply)
    require_tools
    load_environment "${1:-}"
    require_clean_tree
    unset SUPABASE_YES
    [[ -t 0 ]] || die "apply must be run by a person in an interactive terminal."
    require_login
    echo
    echo "You are about to change the HOSTED Supabase project:"
    echo "  environment: $ENV_NAME"
    echo "  project:     $PROJECT_REF ($SUPABASE_URL)"
    echo "  website:     $SITE_URL"
    echo "  database:    $DB_TARGET_LABEL"
    echo "  1. apply pending migrations in supabase/migrations (additive; reviewed with plan)"
    echo "  2. push auth/API settings from supabase/config.jsonc (email confirmation, password"
    echo "     length, redirect URLs, email templates)"
    [[ "$ENV_NAME" == "production" ]] && echo "  !! This is PRODUCTION. Make sure a backup exists (Dashboard → Database → Backups)."
    echo "The Supabase CLI shows each change and asks again before writing."
    read -r -p "Type the project ref to continue: " typed
    [[ "$typed" == "$PROJECT_REF" ]] || die "Cancelled: the project ref did not match. Nothing was changed."
    step "1/2 Migrations"
    supabase db push --remote="$DB_TARGET"
    step "2/2 Auth and API settings"
    supabase config push --remote="$PROJECT_REF"
    step "Checking the result"
    supabase migration list --remote="$DB_TARGET"
    echo
    echo "✓ Done. Now run: npm run hosted -- verify $ENV_NAME"
    ;;

  verify)
    require_tools
    load_environment "${1:-}"
    key="$(publishable_key)"
    [[ -n "$key" ]] || die "Could not read the publishable key. Export SUPABASE_PUBLISHABLE_KEY (Dashboard → Project Settings → API Keys) and retry."
    SUPABASE_PUBLISHABLE_KEY="$key" node "$ROOT/scripts/verify-supabase.mjs" --url "$SUPABASE_URL" --site-url "$SITE_URL"
    ;;

  drift)
    require_tools
    load_environment "${1:-}"
    require_login
    step "Comparing $ENV_NAME ($DB_TARGET_LABEL) with supabase/migrations (read-only; needs Docker)"
    schema_drift "$DB_TARGET"
    ;;

  env)
    require_tools
    load_environment "${1:-}"
    key="$(publishable_key)"
    echo "# Environment variables for the website ($ENV_NAME). Set them in Vercel:"
    echo "# Project → Settings → Environment Variables. Never commit real values."
    echo "NEXT_PUBLIC_SITE_URL=$SITE_URL"
    echo "NEXT_PUBLIC_SUPABASE_URL=$SUPABASE_URL"
    echo "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${key:-<Dashboard → Project Settings → API Keys → publishable key>}"
    echo "SUPABASE_SECRET_KEY=<Dashboard → Project Settings → API Keys → secret key; mark it Sensitive in Vercel>"
    ;;

  rehearse)
    # Proves the hosted path (Supabase CLI `db push`) on a throw-away local stack.
    require_tools
    [[ "${1:-}" == "--yes" || -t 0 ]] || die "rehearse deletes the LOCAL stack's data; pass --yes to confirm."
    if [[ "${1:-}" != "--yes" ]]; then
      read -r -p "This deletes the LOCAL stack's data (never a hosted project). Continue? [y/N] " ok
      [[ "$ok" == "y" || "$ok" == "Y" ]] || die "Cancelled."
    fi
    LOCAL_ENV="$ROOT/supabase/local/.env"
    step "Fresh local stack without migrations"
    bash "$ROOT/scripts/local-stack.sh" down
    SKIP_MIGRATIONS=1 bash "$ROOT/scripts/local-stack.sh" up
    pw="$(conf_value "$LOCAL_ENV" POSTGRES_PASSWORD)"
    anon="$(conf_value "$LOCAL_ENV" ANON_KEY)"
    [[ -n "$pw" && -n "$anon" ]] || die "Local stack credentials not found."
    db_url="postgresql://postgres:${pw}@127.0.0.1:54322/postgres"
    step "Dry run (the same command plan runs against a hosted project)"
    supabase db push --remote="$db_url" --dry-run
    step "Applying migrations with the Supabase CLI"
    supabase db push --remote="$db_url" --yes
    step "Migration history"
    supabase migration list --remote="$db_url"
    # Keep scripts/local-stack.sh's own record in step, so `up` does not re-apply them.
    bash "$ROOT/scripts/local-stack.sh" psql -c "create table if not exists supabase_migrations.applied (version text primary key, applied_at timestamptz not null default now())" >/dev/null
    for file in "$ROOT"/supabase/migrations/*.sql; do
      v="$(basename "$file" .sql)"
      bash "$ROOT/scripts/local-stack.sh" psql -c "insert into supabase_migrations.applied (version) values ('$v') on conflict do nothing" >/dev/null
    done
    bash "$ROOT/scripts/local-stack.sh" psql -c "notify pgrst, 'reload schema'" >/dev/null
    step "Demo data"
    bash "$ROOT/scripts/local-stack.sh" demo
    step "Security checks (the same checks verify runs against a hosted project)"
    SUPABASE_PUBLISHABLE_KEY="$anon" node "$ROOT/scripts/verify-supabase.mjs" \
      --url "http://localhost:54321" --site-url "http://localhost:3000" --local
    step "Schema drift check (the same check drift runs against a hosted project)"
    schema_drift "$db_url"
    echo
    echo "✓ Rehearsal passed. For the full browser suite: npm run test:e2e"
    ;;

  help | *)
    sed -n '3,22p' "$0" | sed 's/^# \{0,1\}//'
    [[ "$cmd" == "help" ]] || exit 2
    ;;
esac
