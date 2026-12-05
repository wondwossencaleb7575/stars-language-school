# Project Structure

**Stars Language School's Digital Learning Platform**, developed by Eagle Labs. TypeScript throughout, strict mode.

Everything below exists in the repository. Folders marked *(P*n*)* are empty placeholders (`.gitkeep`) that are
filled in that phase, so the layout is agreed before code arrives.

```
stars-language-school/
├── .env.example                  Environment template: placeholders only, never real values
├── .gitignore                    Blocks .env*, build output, Supabase local state
├── eslint.config.mjs             Next.js core-web-vitals + TypeScript rules; blocks NEXT_PUBLIC_*SECRET*
├── next.config.ts                Security headers, no x-powered-by
├── package.json                  Scripts: dev, build, lint, typecheck, test, test:db, check
├── postcss.config.mjs            Tailwind CSS v4
├── tsconfig.json                 strict, noUncheckedIndexedAccess, "@/*" → src/*
├── vitest.config.mts             Unit tests
│
├── docs/                         Architecture and decisions (this folder)
│
├── scripts/
│   └── test-db.sh                Throw-away PostgreSQL: apply migrations, run RLS tests
│
├── supabase/
│   ├── migrations/               Forward-only SQL migrations (schema, functions, RLS)
│   ├── tests/                    00_supabase_stub.sql (local stand-in for Supabase), rls_test.sql
│   └── seed.sql                  Intentionally empty: no invented business data
│
├── src/
│   ├── app/                      Next.js App Router: ROUTES ONLY (thin: validate, authorize, call services)
│   │   ├── layout.tsx            Root layout, metadata from brand config, noindex during foundation
│   │   ├── page.tsx              Temporary foundation page (replaced in P2)
│   │   ├── not-found.tsx
│   │   ├── globals.css           Tailwind import + design tokens
│   │   ├── (public)/             (P2) Home, about, courses, course detail, plans, legal pages
│   │   ├── (auth)/               (P2) Sign in, register, verify email, forgot/reset password, auth callback
│   │   ├── (student)/dashboard/  (P2) Student dashboard: membership, my courses, lessons, payments, profile
│   │   ├── (instructor)/instructor/ (P3) Instructor dashboard: assigned courses, lessons, students' progress
│   │   ├── (admin)/admin/        (P3) Admin dashboard: students, courses, instructors, plans, payments, settings
│   │   └── api/
│   │       └── webhooks/
│   │           ├── chapa/              (P4) Signed payment webhooks
│   │           └── cloudflare-stream/  (P5) Signed video webhooks
│   │
│   ├── components/
│   │   ├── ui/                   (P2) Accessible primitives: Button, Input, Field, Card, Badge, Dialog, Table…
│   │   └── layout/               (P2) Headers, footers, dashboard shells, navigation
│   │
│   ├── config/
│   │   └── brand.ts              Branding configuration (client-supplied facts only)
│   │
│   ├── lib/                      Framework-light building blocks, safe to unit test
│   │   ├── access/lesson-access.ts   Lesson access decision with reasons (mirrors the DB rule)
│   │   ├── auth/permissions.ts       Role model + authorization matrix (can / assertCan)
│   │   ├── env/public.ts             Validated NEXT_PUBLIC_* values
│   │   ├── env/server.ts             Validated server secrets (server-only)
│   │   ├── security/headers.ts       CSP and security headers
│   │   ├── supabase/server.ts        Client AS THE USER (RLS applies), the default
│   │   ├── supabase/browser.ts       Client for Client Components (publishable key)
│   │   ├── supabase/admin.ts         PRIVILEGED client (secret key, server-only, trusted jobs)
│   │   ├── utils/money.ts            Minor-unit money helpers
│   │   └── validation/common.ts      Shared zod schemas
│   │
│   ├── server/                   Server-only business logic (imports "server-only")
│   │   ├── db/                   (P2) Typed query helpers per entity
│   │   └── services/
│   │       ├── courses/          (P3) Catalog and content management
│   │       ├── students/         (P3) Directory, suspension, manual grants, anonymisation
│   │       ├── payments/         (P4) Chapa client, verification, fulfilment, reconciliation
│   │       ├── video/            (P5) Stream uploads, token signing, webhook handling
│   │       └── notifications/    (P5) In-app + email
│   │
│   └── types/
│       └── domain.ts             Status vocabularies (kept in sync with SQL CHECKs by a test)
│
└── tests/
    ├── support/                  Test helpers
    └── unit/                     Vitest unit tests (permissions, lesson access, headers, money, validation, schema sync)
```

## Separation of concerns

| Concern | Location |
|---|---|
| Application routes | `src/app/**` (route groups per audience) |
| Public pages | `src/app/(public)` |
| Student dashboard | `src/app/(student)/dashboard` |
| Instructor dashboard | `src/app/(instructor)/instructor` |
| Admin dashboard | `src/app/(admin)/admin` |
| Reusable UI | `src/components/ui`, `src/components/layout` |
| Backend services | `src/server/services/*` |
| Database operations | `src/server/db`, `src/lib/supabase/*`, `supabase/migrations` |
| Authentication | Supabase Auth via `src/lib/supabase/*`, `(auth)` routes, `src/proxy.ts` (P2) |
| Authorization | `src/lib/auth/permissions.ts`, `src/lib/access/*`, RLS in migrations |
| Payment services | `src/server/services/payments`, `src/app/api/webhooks/chapa` |
| Video services | `src/server/services/video`, `src/app/api/webhooks/cloudflare-stream` |
| Course management | `src/server/services/courses` |
| Validation | `src/lib/validation` |
| Types | `src/types` (+ generated `database.ts` in P2) |
| Utilities | `src/lib/utils` |
| Configuration | `src/config`, `src/lib/env`, root config files |
| Documentation | `docs/` |
| Database migrations | `supabase/migrations` |
| Tests | `tests/unit`, `supabase/tests`, `tests/e2e` (P6, Playwright) |

## Conventions

- **Dependency direction**: `app` → `server/services` → `server/db` / `lib`. `lib` never imports from `app` or
  `server`. Client Components never import from `server` or `lib/env/server` (the `server-only` import enforces this).
- **Every mutation** follows the same steps: validate (zod), then authenticate (`getUser`), then authorize (`assertCan`
  plus RLS), then service, then audit when an admin acts.
- **Naming**: files `kebab-case.ts`; React components `PascalCase`; database `snake_case`; status values match the
  SQL CHECK lists in `src/types/domain.ts`.
- **Scripts**: `npm run check` (typecheck + lint + unit tests) and `npm run test:db` (migrations + RLS) must pass
  before every merge (enforced by CI in P6).
