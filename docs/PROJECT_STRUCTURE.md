# Project Structure

**Stars Language School's Digital Learning Platform**, developed by Eagle Labs. TypeScript throughout, strict mode.

Everything below exists in the repository (updated for Phase 2). Folders marked *(P*n*)* are empty placeholders
(`.gitkeep`) that are filled in that phase.

```
stars-language-school/
├── .env.example                  Environment template: placeholders only, never real values
├── eslint.config.mjs             Next.js core-web-vitals + TypeScript rules; blocks NEXT_PUBLIC_*SECRET*
├── next.config.ts                Security headers, image sources (Supabase Storage), Server Action body limit
├── package.json                  Scripts: dev, build, check, test, test:db, test:e2e, stack:*
├── playwright.config.ts          Browser tests (local stack + dev server only)
├── vitest.config.mts             Unit tests
│
├── AGENTS.md                     Rules for AI coding assistants (Next.js block + project rules)
├── docs/                         Architecture, decisions, phase reports, AUTHENTICATION.md, GO_LIVE_RUNBOOK.md
│
├── scripts/
│   ├── local-stack.sh            Local Supabase stack: up, demo, types, env, psql, down
│   ├── hosted.sh                 Hosted Supabase: doctor, plan, apply, verify, drift, env, rehearse
│   ├── verify-supabase.mjs       Read-only security checks against any Supabase project (as a visitor)
│   └── test-db.sh                Throw-away PostgreSQL: apply migrations, run RLS tests
│
├── supabase/
│   ├── config.jsonc              Auth/API settings pushed to HOSTED projects (Supabase CLI; minimal, no secrets)
│   ├── environments/             staging.conf, production.conf: project ref + website address (no secrets)
│   ├── migrations/               Forward-only SQL migrations (schema, functions, RLS, Phase 2 additions)
│   ├── templates/                Auth email templates (confirmation, recovery, email change)
│   ├── local/                    docker-compose.yml, gateway config, demo-data.sql (LOCAL ONLY)
│   ├── tests/                    00_supabase_stub.sql (local stand-in for Supabase), rls_test.sql
│   └── seed.sql                  Intentionally empty: no invented business data
│
├── src/
│   ├── proxy.ts                  Session refresh; visitors away from /dashboard; signed-in users away from /login
│   ├── app/                      Next.js App Router: ROUTES ONLY (thin: validate, authorize, call services)
│   │   ├── layout.tsx            Root layout, fonts, metadata from brand config (noindex until launch)
│   │   ├── not-found.tsx, globals.css, fonts.ts
│   │   ├── (public)/             Home, about, courses ((catalog) list + [slug] detail + preview lessons),
│   │   │                         instructors, membership (+ [code]), FAQ, contact, privacy, terms, error.tsx
│   │   ├── (auth)/               login, register, forgot-password, reset-password, account-unavailable,
│   │   │                         auth/confirm (email link landing, route handler)
│   │   ├── (student)/dashboard/  Overview, courses (+ [slug], lessons), membership, profile, help
│   │   ├── (instructor)/instructor/ (P3) Instructor dashboard
│   │   ├── (admin)/admin/        (P3) Admin dashboard
│   │   └── api/webhooks/         chapa (P4), cloudflare-stream (P5)
│   │
│   ├── components/
│   │   ├── ui/                   Primitives: Button, Field, PasswordInput, Card, Badge, Alert, Avatar,
│   │   │                         EmptyState, Skeleton, Pagination, Breadcrumbs, Section, PendingContent, icons
│   │   ├── layout/               Site header/footer, mobile nav, nav links, wordmark, flash notices
│   │   ├── site/                 Plan card, FAQ list, learning journey, category grid, contact details,
│   │   │                         payment notice, legal document
│   │   ├── course/               Cover, card, search, category filter, curriculum, enroll form, access panel,
│   │   │                         instructor card, video placeholder
│   │   ├── auth/                 Login, register, forgot/reset password, resend confirmation forms
│   │   ├── dashboard/            Dashboard nav, membership and enrollment status, profile forms
│   │   └── forms/                Contact form
│   │
│   ├── config/
│   │   ├── brand.ts              Branding configuration (client-supplied facts only)
│   │   └── legal.ts              Version and status of the Terms / Privacy text
│   │
│   ├── lib/                      Framework-light building blocks, safe to unit test
│   │   ├── access/               lesson-access, membership state, course call-to-action decision
│   │   ├── auth/permissions.ts   Role model + authorization matrix (can / assertCan)
│   │   ├── env/                  Validated public values and server secrets (server-only)
│   │   ├── security/headers.ts   CSP and security headers
│   │   ├── supabase/             server (AS THE USER, default), public (cookie-less, cached public data),
│   │   │                         browser, admin (secret key, server-only), cookie options
│   │   ├── storage.ts            Public/signed Storage URLs
│   │   ├── utils/                cn, money, format (dates in the school's time zone, durations, prices)
│   │   └── validation/           zod schemas: common, auth, image type sniffing
│   │
│   ├── server/                   Server-only code (imports "server-only")
│   │   ├── actions/              Server Actions: auth, account, enroll, contact (+ shared form state)
│   │   ├── auth/session.ts       getSession / requireStudent (server-side checks)
│   │   ├── db/                   Typed queries: catalog, plans, site settings, student data, cache policy
│   │   ├── security/rate-limit.ts  Application rate limits (PostgreSQL counters, hashed subjects)
│   │   ├── course-viewer.ts      What a visitor or student may do on a course page
│   │   └── services/             courses, students (P3), payments (P4), video, notifications (P5)
│   │
│   └── types/
│       ├── database.ts           GENERATED from the schema (npm run stack:types)
│       └── domain.ts             Status vocabularies (kept in sync with SQL CHECKs by a test)
│
└── tests/
    ├── support/                  Test helpers (server-only stub)
    ├── unit/                     Vitest: permissions, access decisions, validation, formatting, schema sync…
    └── e2e/                      Playwright + axe: auth, learning, profile, public, accessibility, responsive
```

## Separation of concerns

| Concern | Location |
|---|---|
| Application routes | `src/app/**` (route groups per audience) |
| Public pages | `src/app/(public)` |
| Student dashboard | `src/app/(student)/dashboard` |
| Instructor dashboard | `src/app/(instructor)/instructor` |
| Admin dashboard | `src/app/(admin)/admin` |
| Reusable UI | `src/components/ui`, `src/components/layout`; feature components in `src/components/{site,course,auth,dashboard,forms}` |
| Backend services | `src/server/services/*` |
| Database operations | `src/server/db`, `src/server/actions`, `src/lib/supabase/*`, `supabase/migrations` |
| Authentication | Supabase Auth via `src/lib/supabase/*`, `(auth)` routes, `src/proxy.ts`, `src/server/auth/session.ts`, `src/server/actions/auth.ts` |
| Authorization | `src/lib/auth/permissions.ts`, `src/lib/access/*`, RLS in migrations |
| Payment services | `src/server/services/payments`, `src/app/api/webhooks/chapa` |
| Video services | `src/server/services/video`, `src/app/api/webhooks/cloudflare-stream` |
| Course management | `src/server/services/courses` |
| Validation | `src/lib/validation` |
| Types | `src/types` (`database.ts` generated, `domain.ts` hand-written) |
| Utilities | `src/lib/utils` |
| Configuration | `src/config`, `src/lib/env`, root config files |
| Documentation | `docs/` |
| Database migrations | `supabase/migrations` |
| Tests | `tests/unit`, `supabase/tests`, `tests/e2e` (Playwright + axe, since P2) |

## Conventions

- **Dependency direction**: `app` → `server/services` → `server/db` / `lib`. `lib` never imports from `app` or
  `server`. Client Components never import from `server` or `lib/env/server` (the `server-only` import enforces this), with
  one deliberate exception: they import Server Actions from `src/server/actions` (`'use server'` files), which run on
  the server and reach the browser only as references.
- **Every mutation** follows the same steps: validate (zod), then authenticate (`getUser`), then authorize
  (`assertCan` plus RLS), then service, then audit when an admin acts. Actions open to abuse also pass a rate limit
  (`src/server/security/rate-limit.ts`).
- **Naming**: files `kebab-case.ts`; React components `PascalCase`; database `snake_case`; status values match the
  SQL CHECK lists in `src/types/domain.ts`.
- **Scripts**: `npm run check` (typecheck + lint + unit tests), `npm run test:db` (migrations + RLS) and
  `npm run test:e2e` (browser, local stack) must pass
  before every merge (enforced by CI in P6).
