# Phase 1 Final Report: Foundation & Architecture

**Client:** Stars Language School · **Developer:** Eagle Labs · **Date:** 5 December 2026
**Deliverable location:** repository `wondwossencaleb7575/stars-language-school`, branch `phase-1-foundation`
(pushed on 5 December 2026 with the client-side owner's explicit permission; no pull request, no deployment).

Legend: **[Implemented]** exists in the repository and was tested · **[Planned]** is designed in the docs and built
in a later phase.

---

## 1. Executive summary

Phase 1 is complete in substance. The foundation for Stars Language School's Digital Learning Platform is designed,
documented, and partly implemented where implementation de-risks later phases:

- The **database** (26 tables, access functions, triggers, Row Level Security) is **written and tested**. On a
  throw-away PostgreSQL 16 it passes **85 integrity and authorization checks**, including privilege escalation,
  IDOR, expired and suspended members, and "subscriber but not enrolled".
- The **application scaffold** (Next.js 16, TypeScript strict, Tailwind 4) builds and passes typecheck, lint and **41
  unit tests**. Security headers were verified on a running production build.
- **Nine architecture documents** cover every Phase 1 task, with 15 diagrams, all render-checked.

The audit changed the picture. The original subscription bot is a 127-line prototype with **no payment
integration**: its "Buy Access" button grants paid access for free. It also has a **leaked bot token** in its
history. Its value is the workflow it describes, not its code. The truly reusable asset is Eagle Labs' own
`eagle-labs-academy`, whose proven Chapa verification and idempotent fulfilment design is adopted.

Nothing was deployed or connected to any Supabase, Chapa, Telebirr or Cloudflare account. The branch was pushed
only after explicit permission. No existing
repository was modified. Phase 2 has not been started.

## 2. Project audit findings ([PROJECT_AUDIT.md](PROJECT_AUDIT.md))

| Finding | Consequence |
|---|---|
| `stars-language-school` repository was empty | The foundation was created there (locally) |
| Bot: Telegram, SQLite, 2 commits, 4 files | Concept reused. Code discarded. |
| Bot "Buy Access" sets `paid = 1` with no payment (critical) | Never carried forward. Bot `paid` data is not payment evidence. |
| Bot token in git history (critical) | **Revoke in @BotFather** |
| Identity by Telegram username, hard-coded admins | Replaced by Supabase Auth plus database roles |
| `eagle-labs-academy`: tested Chapa verify and webhook, idempotent fulfilment, Telebirr receipt check, enrollment access | Design ported to TypeScript in Phase 4 |
| `Exam-portal`: Supabase defence-in-depth, migration tests | Practices adopted |
| `HUMS-Portfolio` is another client's site. It has a DB password in its **public** git history. | Not used for Stars. **Reset that password.** |

## 3. Final system architecture ([SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md))

A single Next.js application on Vercel (Server Components, Server Actions, Route Handlers, Cron) on top of
Supabase (Auth, PostgreSQL with RLS, Storage), with Chapa/Telebirr for payments and Cloudflare Stream for video.
User-initiated work runs **as the user**, so RLS applies. The privileged key is reserved for verified payment
fulfilment, signed webhooks, cron jobs and Auth admin actions. The core chain *Student → Membership → Enrollment →
Course → Lesson → Video* keeps registration, subscription and enrollment as separate facts. Access is recomputed on
every request, so it can't go stale.

## 4. Database architecture ([DATABASE_DESIGN.md](DATABASE_DESIGN.md))

**[Implemented]** 26 tables: the 17 requested, plus `user_roles`, `course_modules`, `lesson_contents`,
`lesson_resources`, `plan_courses`, `subscription_periods`, `refunds` and `webhook_events`, each justified in the
design. Highlights:

- UUID keys, foreign keys, CHECK constraints, partial unique indexes and `updated_at` triggers.
- Money stored in integer minor units.
- Exactly-once fulfilment is enforced by the database (`subscription_periods.payment_id UNIQUE`). A provider
  transaction can't be credited twice. `succeeded` requires `verified_at`.
- Append-only `payment_events` and `admin_audit_logs`.
- Forward-only, non-destructive migration strategy (local → staging → production, with a backup first).

## 5. Authentication and authorization ([SECURITY_ARCHITECTURE.md](SECURITY_ARCHITECTURE.md))

- Supabase Auth: registration, email verification, password recovery, cookie sessions. **[Planned P2]**
  (database trigger **[Implemented]**)
- Five roles. *Visitor* and *Active Subscriber* are not stored: the first is no session, the second is computed
  live.
- Three enforcement layers: route guard, server checks (`permissions.ts`, **[Implemented]**) and RLS (**[Implemented]**,
  authoritative).
- Detailed authorization matrix (§A.4). Secure admin bootstrap. Suspension that voids all roles at once and bans
  the Auth session. Audited role management with last-admin protection.

## 6. Payment architecture ([PAYMENT_ARCHITECTURE.md](PAYMENT_ARCHITECTURE.md))

**[Planned P4]**, with the database side **[Implemented]**. Server-set prices. Chapa hosted checkout, then
**server-to-server verification** (status, reference, amount, currency, mode). Idempotent fulfilment from the return
page, callback, webhook or reconciliation. Signed, de-duplicated webhooks. Manual renewal that extends from the
period end. Expiry enforced by timestamps. Failure, refund and reconciliation flows. Six sequence and state
diagrams. Telebirr: through Chapa's checkout (to confirm), direct merchant API after onboarding, or admin-reviewed
manual submission.

## 7. Video architecture ([VIDEO_ARCHITECTURE.md](VIDEO_ARCHITECTURE.md))

**[Planned P5]**, with tables and the access function **[Implemented]**. Direct browser-to-Stream uploads with
one-time URLs. `requireSignedURLs` on all protected videos. Short-lived tokens self-signed on the server **per
lesson** after the same access check that guards lesson content. Signed Stream webhooks. Progress heartbeats with
server-side clamping. Honest limits (no DRM).

## 8. Design system ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md))

**[Implemented]** semantic design tokens (neutral placeholders, OKLCH), system font stack with Ethiopic fallbacks,
focus and reduced-motion base styles, and branding config holding only client-supplied facts. **[Planned]**
component standards, WCAG 2.2 AA requirements, and student, instructor and admin dashboard plans.

## 9. Project directory structure ([PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md))

**[Implemented]** route groups `(public)`, `(auth)`, `(student)/dashboard`, `(instructor)/instructor`,
`(admin)/admin`, `api/webhooks/*`, plus `components/`, `config/`, `lib/` (access, auth, env, security, supabase,
utils, validation), `server/services/*`, `types/`, `supabase/`, `tests/`, `docs/`.

## 10. Files created

All in `stars-language-school` (branch `phase-1-foundation`):

| Area | Files |
|---|---|
| Docs | `docs/PROJECT_AUDIT.md`, `SYSTEM_ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `SECURITY_ARCHITECTURE.md`, `PAYMENT_ARCHITECTURE.md`, `VIDEO_ARCHITECTURE.md`, `PROJECT_STRUCTURE.md`, `DESIGN_SYSTEM.md`, `ROADMAP.md`, `PHASE_1_REPORT.md`; `README.md`, `CHANGELOG.md` |
| Database | `supabase/migrations/20261205000100_foundation_schema.sql`, `…000200_access_functions_and_triggers.sql`, `…000300_row_level_security.sql`; `supabase/tests/00_supabase_stub.sql`, `supabase/tests/rls_test.sql`; `supabase/seed.sql` (empty by design); `scripts/test-db.sh` |
| App | `src/app/layout.tsx`, `page.tsx`, `not-found.tsx`, `globals.css`; `src/config/brand.ts`; `src/lib/access/lesson-access.ts`, `auth/permissions.ts`, `env/public.ts`, `env/server.ts`, `security/headers.ts`, `supabase/{server,browser,admin}.ts`, `utils/money.ts`, `validation/common.ts`; `src/types/domain.ts`; `.gitkeep` placeholders for Phase 2–5 folders |
| Tests | `tests/unit/permissions.test.ts`, `lesson-access.test.ts`, `foundation.test.ts`, `tests/support/server-only-stub.ts` |
| Config | `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.mts`, `.gitignore`, `.env.example` |

## 11. Files modified

**None** in any pre-existing repository. `telegram-bot`, `eagle-labs-academy`, `Exam-portal` and `HUMS-Portfolio` were
read only.

## 12. Dependencies changed

New project, so everything is added. Versions are pinned exactly, with `package-lock.json`. `npm audit`: 0
vulnerabilities.

| Package | Version | Why |
|---|---|---|
| next, react, react-dom | 16.5.0, 19.3.1, 19.3.1 | Approved stack |
| @supabase/supabase-js, @supabase/ssr | 2.120.0, 0.12.7 | Approved stack: SSR-safe cookie sessions |
| zod | 4.6.7 | Input and environment validation (security baseline) |
| server-only | 0.0.1 | Build-time guard that keeps secrets out of client bundles |
| tailwindcss, @tailwindcss/postcss | 4.3.5 | Approved stack |
| typescript, @types/* | 6.0.3 | Approved stack |
| eslint, eslint-config-next | 9.39.5, 16.5.0 | Linting |
| vitest | 5.1.2 | Unit tests |

**No change to the proposed stack.** The latest stable majors were used (Next.js 16, TypeScript 6, Tailwind 4). This
is listed as risk R12, with a fallback.

## 13. Tests performed

| Test | Result |
|---|---|
| `npm run test:db`: throw-away PostgreSQL 16.5, Supabase stand-in, all 3 migrations, `rls_test.sql` | **85/85 passed** |
| Mutation test: weakened the "own payments" policy, re-ran the suite | Correctly **failed** (the suite detects regressions) |
| `npm test`: Vitest | **41/41 passed** (authorization matrix, lesson access, headers, money, validation, TS↔SQL vocabulary sync) |
| `tsc --noEmit` (strict) | Passed |
| `eslint .` | Passed |
| `next build` (production) | Passed |
| Running production server | `/` 200, unknown route 404, all security headers present, 0 browser console errors |
| Mermaid diagrams (15) rendered with Mermaid 11 in Chromium | All valid |
| `npm audit` | 0 vulnerabilities |

**Not tested (no accounts exist yet; by design for Phase 1):** a real Supabase project (the stand-in emulates
`auth.users`, `auth.uid()` and API roles), Chapa, Telebirr, Cloudflare Stream, email delivery, end-to-end browser
flows.

## 14. Remaining technical issues

| # | Issue | Plan |
|---|---|---|
| T1 | ~~Work existed only on a local branch~~: **resolved**, pushed to `phase-1-foundation` with permission | Because the repository was empty, GitHub made `phase-1-foundation` its default branch. Create `main` from it (or rename) when convenient. |
| T2 | Migrations verified on plain PostgreSQL with a Supabase stand-in, not on Supabase itself | Apply to a staging Supabase project at the start of Phase 2 and re-run checks |
| T3 | CSP still allows `'unsafe-inline'` scripts | Nonce-based CSP via `proxy.ts` in Phase 6 |
| T4 | `proxy.ts` (session refresh, route guards) not yet created | Phase 2 with authentication |
| T5 | Generated database types (`src/types/database.ts`) need a Supabase project | Phase 2 |
| T6 | Supabase CLI local stack (`supabase/config.toml`) not initialised (needs Docker and a project decision) | Phase 2 |
| T7 | Business functions designed but not yet built: `enroll_in_course`, `fulfill_payment`, `record_lesson_progress`, `expire_memberships`, refund-total check, anonymisation | Phases 2–5 as scheduled |
| T8 | App-level rate-limit store not yet chosen in code (PostgreSQL counter recommended) | Phase 2 |
| T9 | Exposed credentials in `telegram-bot` and `HUMS-Portfolio` history | Owner action: rotate (outside this repo) |

## 15. Decisions requiring your approval

**Process**

1. ~~**Push permission.**~~ Granted, and `phase-1-foundation` was pushed. Still open: the repository is **public**. Should it be
   private (client code and security design)? Should the default branch be `main`?
2. **Credential rotation (urgent).** Revoke the Telegram bot token (S1) and reset the HUMS database password (S2).
3. **Reuse of Eagle Labs Academy logic** in client work (internal IP decision for Eagle Labs).

**Product and business** (Stars Language School inputs; nothing is invented meanwhile)

4. Membership plans: names, prices, durations, which courses each includes (or "all courses"), visibility.
5. Courses, categories, levels, target languages, instructors, and their content.
6. Should subscribers **enroll** in plan courses themselves (current design, per the brief), or be auto-enrolled in all
   plan courses?
7. Free-preview lessons: visible to visitors (current design) or to registered students only?
8. Sell individual courses as well as memberships? (Supported in the schema, off by default.)
9. Grace period after expiry? (Default: none.) Effect of a full refund on access? (Default: the period it paid for
   is cancelled.)
10. Interface languages: English only, or English and Amharic (or others)?
11. Brand assets: logo, colours, fonts, imagery, approved copy, contact details, privacy policy and terms.
12. Show "Developed by Eagle Labs" in the footer? (Default: off.)

**Payments**

13. Telebirr route: (A) through Chapa's checkout at launch [recommended], (B) direct merchant API (requires Ethio
    Telecom onboarding by Stars Language School), (C) admin-reviewed manual submissions as a fallback. Any
    combination.
14. The Chapa merchant account must be **in Stars Language School's name** (the merchant of record), with Eagle Labs
    given developer access.

**Platform and operations**

15. Hosting plans: Vercel commercial plan (the Hobby tier doesn't allow commercial use), and a Supabase plan with
    backups and point-in-time recovery for production. Cost owner?
16. Require MFA for administrators (recommended).
17. Who may upload videos and publish lessons: administrators only (current), or instructors too?
18. Approve the latest framework majors (Next.js 16, TypeScript 6, Tailwind 4), or pin to the previous major.

## 16. Phase 1 completion checklist

| Item | Status |
|---|---|
| Existing project audited | ✅ |
| Original bot workflows documented | ✅ |
| Reusable functionality identified | ✅ (bot concept, Eagle Labs Academy payment and access logic) |
| Stars Language School platform requirements documented | ✅ (from the brief; business specifics pending, §15) |
| Eagle Labs and client responsibilities distinguished | ✅ |
| Complete system architecture designed | ✅ |
| Architecture diagram created | ✅ |
| Database schema documented | ✅ (and implemented and tested) |
| Entity relationship diagram created | ✅ |
| Authentication architecture completed | ✅ (design; UI in P2) |
| Authorization matrix created | ✅ (and enforced in RLS and code, tested) |
| Payment architecture documented | ✅ |
| Video architecture documented | ✅ |
| Project structure established | ✅ |
| Security baseline documented | ✅ |
| Design system documented | ✅ |
| Environment template created | ✅ |
| Remaining five phases planned | ✅ |
| Technical risks identified | ✅ |
| Existing functionality preserved | ✅ (no existing repository modified) |
| No unauthorized deployment or GitHub push | ✅ (push made only after explicit permission; no deployment) |

## 17. Readiness assessment for Phase 2

**Technically ready.** The schema, authorization model, structure, tokens and tooling are in place and tested.

Phase 2 can start as soon as these are in hand:

1. Approval of this architecture (push permission: granted).
2. A **staging Supabase project** (owned by or for Stars Language School) to apply the migrations.
3. At minimum, provisional decisions on §15.6, 7, 10 and 12, plus **the content of the public pages**: Stars
   Language School's own description, and its plans and courses (placeholders are only neutral until then).

Payments (Chapa merchant account) and Cloudflare Stream accounts aren't needed until Phases 4 and 5, but applying
early avoids delays (risk R1).
