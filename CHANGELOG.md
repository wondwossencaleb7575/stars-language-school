# Changelog

All notable changes to Stars Language School's Digital Learning Platform (developed by Eagle Labs).

## [0.1.0] Phase 1: Foundation & Architecture (2026-12-05, branch `phase-1-foundation`, pushed with permission)

### Added
- Architecture documentation in `docs/`: project audit, system architecture, database design, security
  architecture (authentication, authorization, security baseline), payment architecture, video architecture,
  project structure, design system, six-phase roadmap, Phase 1 report.
- Database migrations (`supabase/migrations/`): 26 tables with constraints and indexes; access functions in a
  non-exposed `private` schema; sign-up, e-mail sync, last-admin, append-only and audit triggers; Row Level Security
  and explicit grants on every table. Seeds only the three system roles and safe settings defaults.
- Database test harness: `scripts/test-db.sh`, `supabase/tests/00_supabase_stub.sql` (test-only Supabase stand-in),
  `supabase/tests/rls_test.sql` (85 checks).
- Next.js 16 + TypeScript (strict) + Tailwind CSS 4 scaffold: route groups per audience, security headers,
  branding config, design tokens, validated environment modules, Supabase clients (user and privileged),
  authorization matrix (`permissions.ts`), lesson access decision, money and validation helpers.
- Unit tests (Vitest, 41 tests), ESLint config with a rule against public secrets.
- `.env.example` with placeholders only.

### Changed
- Nothing in any existing repository. The original bot (`telegram-bot`) and other Eagle Labs repositories were
  read but not modified.
