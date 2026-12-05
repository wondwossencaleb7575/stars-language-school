# Stars Language School: Digital Learning Platform

The digital learning and membership platform of **Stars Language School**: student registration, paid
memberships, courses and protected video lessons, student dashboards and administration.

Designed, developed and maintained by **Eagle Labs** (*Build. Solve. Launch.*). The platform and its brand belong to
Stars Language School. Eagle Labs is the development partner.

> **Status: Phase 1 of 6 (Foundation & Architecture).** This repository contains the architecture, a tested
> database schema with Row Level Security, the security baseline and the application scaffold. There are no public
> pages, live payments or video playback yet; those arrive in Phases 2–5 ([docs/ROADMAP.md](docs/ROADMAP.md)).

## Stack

Next.js 16 (App Router) · TypeScript (strict) · Tailwind CSS 4 · Supabase (PostgreSQL, Auth, Storage) ·
Cloudflare Stream · Chapa and Telebirr · Vercel.

## Getting started

Requirements: Node.js 20.9+ (22 recommended). PostgreSQL 15+ server binaries are needed only for the database
tests.

```bash
npm ci
cp .env.example .env.local     # fill in development values only; never commit this file
npm run dev                    # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Develop, build, serve |
| `npm run check` | Typecheck + lint + unit tests |
| `npm run test` | Unit tests (Vitest) |
| `npm run test:db` | Creates a **throw-away** local PostgreSQL, applies every migration, runs the authorization test suite. Never touches Supabase. |

## Documentation

| Document | Contents |
|---|---|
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
