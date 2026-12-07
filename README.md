# Stars Language School: Digital Learning Platform

The digital learning and membership platform of **Stars Language School**: student registration, paid
memberships, courses and protected video lessons, student dashboards and administration.

Designed, developed and maintained by **Eagle Labs** (*Build. Solve. Launch.*). The platform and its brand belong to
Stars Language School. Eagle Labs is the development partner.

> **Status: Phase 2 of 6 (Public Website & Student Experience), local only.** The public website, real Supabase
> authentication and the student dashboard work against a local Supabase stack. Payments (Phase 4) and video
> playback (Phase 5) are not built: the site says so plainly and simulates neither. Nothing is deployed and no hosted
> Supabase project is used yet ([docs/PHASE_2_REPORT.md](docs/PHASE_2_REPORT.md), [docs/ROADMAP.md](docs/ROADMAP.md)).

## Stack

Next.js 16 (App Router) · TypeScript (strict) · Tailwind CSS 4 · Supabase (PostgreSQL, Auth, Storage) ·
Cloudflare Stream · Chapa and Telebirr · Vercel.

## Getting started

Requirements: Node.js 20.9+ (22 recommended) and Docker (for the local Supabase stack). PostgreSQL 15+ server
binaries are needed only for `npm run test:db`.

```bash
npm ci
npm run stack:up      # local Supabase (Postgres, Auth, Data API, Storage, email inbox); writes .env.local
npm run stack:demo    # optional: clearly-labelled DEMO courses, plans and lessons for local testing only
npm run dev           # http://localhost:3000
```

Emails sent by the local stack (confirmation, password reset) arrive in the local inbox at http://localhost:54324.
The stack generates its own secrets in `supabase/local/.env` (git-ignored) and never touches a hosted project.

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Develop, build, serve |
| `npm run check` | Typecheck + lint + unit tests |
| `npm run test` | Unit tests (Vitest) |
| `npm run test:db` | Creates a **throw-away** local PostgreSQL, applies every migration, runs the authorization test suite. Never touches Supabase. |
| `npm run test:e2e` | Browser tests (Playwright + axe): auth flows, enrollment and lesson access, profile, public pages, accessibility, responsive layout. Needs `stack:up` + `stack:demo`; refuses to run against anything but localhost. |
| `npm run stack:up` / `stack:down` | Start / stop the local stack (`down` deletes its local data) |
| `npm run stack:demo` | Load demo data into the local stack |
| `npm run stack:types` | Regenerate `src/types/database.ts` from the local database after a migration |
| `npm run hosted -- <command> <env>` | Hosted Supabase setup and checks: `doctor`, `plan`, `apply`, `verify`, `drift`, `env`, `rehearse` ([docs/GO_LIVE_RUNBOOK.md](docs/GO_LIVE_RUNBOOK.md)) |

## Documentation

| Document | Contents |
|---|---|
| [docs/PHASE_2_REPORT.md](docs/PHASE_2_REPORT.md) | Phase 2 final report, test results, checklist, Phase 3 readiness |
| [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md) | Auth flows as built, and the hosted Supabase settings they need |
| [docs/GO_LIVE_RUNBOOK.md](docs/GO_LIVE_RUNBOOK.md) | Step by step: create the hosted Supabase project, apply, verify, connect the website |
| [docs/PHASE_1_REPORT.md](docs/PHASE_1_REPORT.md) | Phase 1 final report, decisions needed, readiness |
| [docs/PROJECT_AUDIT.md](docs/PROJECT_AUDIT.md) | Audit of the original subscription bot and reusable assets |
| [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) | System architecture and diagrams |
| [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) | Schema, ERD, indexes, integrity, migrations |
| [docs/SECURITY_ARCHITECTURE.md](docs/SECURITY_ARCHITECTURE.md) | Authentication, authorization matrix, security baseline |
| [docs/PAYMENT_ARCHITECTURE.md](docs/PAYMENT_ARCHITECTURE.md) | Chapa / Telebirr design, sequence diagrams |
| [docs/VIDEO_ARCHITECTURE.md](docs/VIDEO_ARCHITECTURE.md) | Cloudflare Stream and protected playback |
| [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md) | Directory layout and conventions |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Branding tokens, accessibility, dashboard plans |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Six-phase plan, dependencies, risks |

## Security

Never commit credentials. Only `.env.example` (placeholders) is tracked. Report security issues privately to Eagle
Labs.
