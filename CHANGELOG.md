# Changelog

All notable changes to Stars Language School's Digital Learning Platform (developed by Eagle Labs).

## [0.2.1] Hosted Supabase readiness (2026-12-07, branch `phase-2-public-website`)

### Added
- `supabase/config.jsonc`: the auth and API settings this repository manages on hosted projects (email confirmation,
  password length 10, redirect URLs, email templates, sessions, exposed schemas), validated with the Supabase CLI.
- `supabase/environments/{staging,production}.conf`: project ref and website address per environment (no secrets).
- `scripts/hosted.sh` (`npm run hosted -- …`): `doctor`, `plan` (read-only), `apply` (interactive, double
  confirmation), `verify`, `drift`, `env`, and `rehearse` (the apply path on a fresh local stack). Uses the Supabase
  CLI on demand, pinned to 3.5.0.
- `scripts/verify-supabase.mjs`: 42 read-only security checks run as an anonymous visitor; write probes cannot store
  data. Each failure mode was proven by deliberately breaking a local database.
- `docs/GO_LIVE_RUNBOOK.md`; project rules for AI coding assistants in `AGENTS.md` (now committed).

### Changed
- `scripts/local-stack.sh up` accepts `SKIP_MIGRATIONS=1` (used by the rehearsal).
- Docs: AUTHENTICATION, PROJECT_STRUCTURE, ROADMAP, README point to the new tooling.

## [0.2.0] Phase 2: Public Website & Student Experience (2026-12-07, branch `phase-2-public-website`, pushed with permission)

### Added
- Public website: home, about, courses (search, category filter, pagination, empty states), course detail
  (objectives, requirements, curriculum, instructors, access panel), free preview lessons, instructors, membership
  plans and plan detail (prices from the database, "online payment later" notice), FAQ, contact form, privacy and
  terms (marked as drafts to be confirmed).
- Authentication with Supabase Auth: registration (terms acceptance recorded), email confirmation landing
  (`/auth/confirm`), sign in with safe return path, resend confirmation, forgot and reset password, sign out and
  sign out everywhere, account-unavailable page. HttpOnly cookie sessions; neutral answers (no account enumeration).
- Student dashboard: overview, my courses and courses available with the student's membership, enrollment through
  `enroll_in_course()`, course and lesson pages (text content, locked states, video placeholder), membership status
  and history, profile (details, private profile picture, password change), help.
- Migration `20261207000100_phase2_public_site_and_students.sql` (additive): course objectives, requirements,
  duration and featured flag; plan benefits; terms acceptance on profiles; `faq_items` (7 platform help answers for
  the school to review); `contact_messages`; application rate limits; course search, `my_course_access`,
  `enroll_in_course`; avatar and course-media storage buckets with policies; null content settings.
- Local Supabase stack (`scripts/local-stack.sh`, `supabase/local/`), labelled demo data, auth email templates,
  generated `src/types/database.ts`, npm scripts `stack:*` and `test:e2e`.
- Tests: unit tests 41 → 65; database checks 85 → 143; Playwright suite (39 tests: auth, learning, profile, public
  pages, axe accessibility, responsive at 375/768/1440 px).
- Docs: `docs/AUTHENTICATION.md`, `docs/PHASE_2_REPORT.md`; Phase 2 sections in the database, security, design system,
  project structure and roadmap documents.
- Dev dependencies: `@playwright/test` 1.63.0, `@axe-core/playwright` 4.14.1.

### Changed
- `next.config.ts`: image sources limited to the project's public Storage bucket; Server Action body limit 3 MB (for
  2 MB profile pictures).
- The temporary foundation page `src/app/page.tsx` is replaced by the public home page.
- Nothing has been applied to any hosted Supabase project or deployed. The branch was pushed with the owner's
  permission on 2026-12-07.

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
