# Six-Phase Development Roadmap

**Stars Language School's Digital Learning Platform**, delivered by Eagle Labs.

Each phase ends with a demo, a report, and the client's approval before the next begins. Nothing is pushed,
deployed or connected to production services without explicit permission.

---

## Dependency map

```mermaid
flowchart LR
  P1[Phase 1<br/>Foundation and architecture] --> P2[Phase 2<br/>Public website and<br/>student experience]
  P1 --> P3[Phase 3<br/>Admin dashboard and<br/>content management]
  P2 --> P3
  P2 --> P4[Phase 4<br/>Payments and<br/>subscription engine]
  P3 --> P4
  P3 --> P5[Phase 5<br/>Video infrastructure and<br/>advanced features]
  P4 --> P5
  P4 --> P6[Phase 6<br/>Testing, security<br/>and deployment]
  P5 --> P6
```

| Phase | Depends on | Why |
|---|---|---|
| 2 | 1 | Schema, auth model, structure, tokens |
| 3 | 1, 2 | Auth, layouts and UI primitives from P2. Admins need the student model in place. |
| 4 | 2, 3 | Checkout lives in the student UI (P2). Plans are created and payments reviewed in the admin UI (P3). |
| 5 | 3, 4 | Videos are uploaded and attached in admin (P3). Playback must respect paid entitlements (P4). |
| 6 | all | Hardening and launch of the complete system |

**External dependencies (client-side, start now):** Supabase organization and projects (staging, production) ·
Vercel team on a commercial plan · Chapa merchant account (test keys for P4 development, live keys for launch) ·
Telebirr route decision (and Ethio Telecom merchant onboarding if direct) · Cloudflare account with Stream ·
transactional email sender domain · brand assets and content (plans, prices, courses, instructors, copy) · domain
name.

---

## Phase 1: Foundation & Architecture ✅ (this delivery)

Existing project audit, system architecture, database schema with RLS (migrated and tested locally), auth and
authorization design, payment and video architecture, project structure and scaffold, security baseline, design
tokens, environment template, roadmap. See [PHASE_1_REPORT.md](PHASE_1_REPORT.md).

**Exit criteria:** client approval of the architecture and the decisions in the Phase 1 report §15.

## Phase 2: Public Website & Student Experience

| Work | Notes |
|---|---|
| Supabase staging project | Apply migrations, generate types (`src/types/database.ts`), configure Auth (email confirmation, password length, SMTP, redirect URLs) |
| Authentication | Register, verify email, sign in, sign out, forgot and reset password, `proxy.ts` session refresh and guards, account-suspended page |
| UI primitives and layouts | `src/components/ui`, public header and footer, dashboard shell |
| Public website | Home, about Stars Language School (client-supplied copy only), course catalog and course detail with syllabus and preview lessons, membership plans page, contact, privacy and terms (client-approved text) |
| Student dashboard | Membership status card, my courses, available-with-plan courses, `enroll_in_course()` function, lesson page (text content, video placeholder until P5), notifications, profile |
| Checkout entry points | "Choose plan" buttons that lead to a holding state until P4 (no fake payment) |
| Tests | Unit tests, extended RLS tests for new functions, first Playwright flows (register → verify → dashboard) |

**Exit criteria:** a student can register, verify, sign in, browse, enroll in free courses and see their dashboard
on staging.

## Phase 3: Admin Dashboard & Content Management

Student management (directory, profile, suspend and reinstate via server plus Auth ban, manual grants and extensions,
anonymisation) · course, module and lesson management with Markdown editor and sanitised rendering · category and
instructor management, course assignment · plan management (price, duration, included courses, visibility) ·
settings and branding editor (`platform_settings`) · roles management with audit log viewer · instructor dashboard
· operational analytics (registrations, subscribers, revenue placeholders until P4 data, enrollments) · admin MFA
(if approved).

**Exit criteria:** the school can build its catalog and plans and manage students without engineering help.

## Phase 4: Payments & Subscription Engine

Chapa integration (initialize, verify, webhook, return page, ported from the Eagle Labs Academy design) ·
`fulfill_payment()` idempotent activation and renewal · payment history and receipts for students · admin payments
screen with timelines, reconciliation queue and refunds · daily cron (expiry, reminders, pending sweep) · manual
review channel (if approved) · Telebirr direct integration (only if merchant credentials and documentation are
available) · optional per-course purchase (if wanted) · full test plan
([PAYMENT_ARCHITECTURE.md §14](PAYMENT_ARCHITECTURE.md)) in Chapa test mode.

**Exit criteria:** end-to-end purchase, renewal, expiry, failure and refund in sandbox, with no path to paid access
without verification.

## Phase 5: Video Infrastructure & Advanced Features

Cloudflare Stream: direct uploads from admin, webhook processing, signed playback tokens, player with resume ·
progress heartbeats → `record_lesson_progress()` · learning progress UI and course completion · watch history ·
notifications (in-app + transactional email: activation, expiring, expired, new lessons) · learning analytics for
admins and instructors · captions support · optional extras agreed with the client (for example certificates,
quizzes, student groups).

**Exit criteria:** protected playback proven (no token without entitlement, token expiry works), progress tracked
accurately.

## Phase 6: Testing, Security & Deployment

CI (typecheck, lint, unit, database, e2e, secret scanning, `npm audit`) · Playwright end-to-end suites on phone and
desktop · accessibility audit (axe plus manual) · security review (authorization matrix re-test, payment
manipulation attempts, webhook replay, IDOR, CSP nonce hardening, dependency review) · performance (Core Web Vitals
on mid-range phones, caching) · production Supabase (backups/PITR, network restrictions, MFA for owners) · Vercel
production configuration (region, env vars per environment, cron, firewall) · live payment keys after sign-off ·
monitoring and alerting · runbooks (incident, key rotation, restore rehearsal) · admin and operations guides ·
launch checklist · **deployment only with explicit permission**.

**Exit criteria:** client sign-off on the security review and the launch checklist.

---

## Technical risks

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | Telebirr merchant API onboarding is slow or unavailable | High | Medium | Launch with Telebirr through Chapa's checkout (to be confirmed for the merchant account). Manual review fallback. Direct API later without schema changes. |
| R2 | Provider API behaviour differs from documentation (Chapa status values, webhook format, refund support) | Medium | High | Build against test keys early in P4. Verify-before-grant design tolerates webhook quirks. Local fake provider tests. |
| R3 | Business inputs (plans, prices, courses, copy, brand) arrive late | High | Medium | Everything is data-driven and branding is token-based. Placeholders are clearly neutral. Request inputs now (Phase 1 report §15). |
| R4 | Vercel Hobby plan doesn't permit commercial use and limits cron frequency | High | Medium | Budget for a commercial Vercel plan before launch. Daily-only cron fallback is designed in. |
| R5 | Latency from Ethiopia to the hosting regions, and slow mobile networks | Medium | Medium | Static and cached pages, small bundles, adaptive-bitrate video from Cloudflare's network, co-located Supabase and Vercel regions |
| R6 | Video delivery costs grow with usage | Medium | Medium | Usage monitoring, budget alerts, sensible token TTLs, no autoplay |
| R7 | Supabase platform changes (key formats, default grants, Auth behaviour) | Medium | Low | Explicit grants already in migrations. New key names supported. Pinned client versions. |
| R8 | Content leakage by legitimate users (screen recording) | Medium | Medium | Signed short-lived tokens stop sharing links. DRM is out of scope, and the client is informed. |
| R9 | Secret exposure (the Eagle Labs history shows two incidents) | Medium | High | Rules in §B.1, server-only imports, lint rule, secret scanning and push protection in CI, rotation runbook |
| R10 | Data-protection and payment compliance requirements | Medium | High | Minimal data, privacy notice, legal review before launch, no card data stored |
| R11 | Schema evolves during P2–P5 | High | Low | Forward-only migrations, RLS test suite on every change, expand-and-contract |
| R12 | Bleeding-edge framework versions (Next.js 16, TypeScript 6, Tailwind 4) | Low | Medium | Versions pinned exactly. Upgrades deliberate and tested. Fallback to the previous minor is possible. |
