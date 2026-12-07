# Phase 2 Report: Public Website & Student Experience

**Stars Language School: Digital Learning Platform** · developed by **Eagle Labs** · Phase 2 of 6
**Date:** 7 December 2026 · **Branch:** `phase-2-public-website` (pushed to GitHub with the owner's permission on 7 December 2026; **not deployed**)

Labels used throughout:

- ✅ **Functional**: works end to end against a real Supabase backend (the local stack) and is covered by tests.
- 🟡 **Interface ready, awaiting integration**: the screen exists and is honest about what it cannot do yet. The
  missing piece belongs to a later phase or to content the school has not supplied. Nothing is simulated.

---

## 1. Executive summary

Phase 2 turns the Phase 1 foundation into a working public website and student experience for Stars Language
School:

- **Public website (16 routes).** Course discovery (database-driven search, category filter, pagination, empty
  states), course and preview lesson pages, instructors, membership plans with prices from the database, FAQ,
  contact form, and draft legal pages.
- **Authentication.** Real Supabase Auth: registration with email verification, sign in and out, password recovery,
  password change, HttpOnly cookie sessions and server-side route protection.
- **Student dashboard.** Overview, My Courses with real enrollment through a database function, text lessons with
  locked states, membership status and history, profile (details, private profile picture, password) and help.

Everything was built and tested against a **local** Supabase stack (PostgreSQL, Auth, Data API, Storage and an email
inbox, running in Docker). No hosted Supabase project was used, no production data was touched, and nothing was
pushed or deployed. The Phase 1 architecture was preserved. The database changes are one additive migration, and the
four migrations rebuild cleanly from an empty database.

**Test results (final run, fresh database):**

| Check | Result |
|---|---|
| Typecheck, lint | Clean |
| Production build | Succeeds |
| Unit tests | 65/65 |
| Database checks (RLS and functions) | 143/143 |
| Browser tests | 39/39, including 15 accessibility and 5 responsive-layout tests |

**What is not there, by design:**

- Payments (Phase 4) and video playback (Phase 5).
- The admin dashboard (Phase 3).
- The school's real content: logo, colours, texts, courses, plans, contact details and approved legal text.

The site shows clearly marked placeholders where that content belongs and never invents it.

## 2. Public pages implemented

| Page | Route | Status | Notes |
|---|---|---|---|
| Home | `/` | ✅ | Hero, featured courses and categories from the database, learning journey (how the platform works), membership plans from the database, FAQ, calls to action. School-specific texts come from `platform_settings`: neutral defaults or marked placeholders until the school supplies them. |
| About | `/about` | ✅ / 🟡 content | Sections for introduction, mission, vision, philosophy, teaching approach, instructors (from the database) and contact, each shown only when the school supplies it |
| Courses | `/courses` | ✅ | Search (title, summary, level, category, instructor), category chips, pagination, loading skeleton, "no results" and "no courses yet" states |
| Course detail | `/courses/[slug]` | ✅ | Cover, category, level, duration, objectives, requirements, curriculum (modules and lessons with preview or locked markers), instructors, access panel (sign in / enroll / included in membership / price), real 404 for drafts |
| Preview lesson | `/courses/[slug]/lessons/[lessonSlug]` | ✅ / 🟡 video | Free-preview lessons show their text to anyone; other lessons show a locked panel and never send their text. Video area is a labelled placeholder (Phase 5) |
| Instructors | `/instructors`, `/instructors/[slug]` | ✅ | From the database, with their published courses |
| Membership plans | `/membership` | ✅ / 🟡 payment | Name, price, length, benefits and included courses from the database. "Online payment is not available yet" notice; no purchase can be simulated |
| Plan detail (selection) | `/membership/[code]` | ✅ / 🟡 payment | The selection step: what the plan includes, and that payment opens in a later update. No checkout |
| FAQ | `/faq` | ✅ | Expandable answers from `faq_items` (7 platform-help answers for the school to review) |
| Contact | `/contact` | ✅ / 🟡 details | Validated form stored in `contact_messages` (rate limited, bot honeypot). Address, phone, hours and social links show once the school supplies them |
| Login, Registration | `/login`, `/register` | ✅ | See §3 |
| Privacy, Terms | `/privacy`, `/terms` | 🟡 draft | Structured drafts, clearly marked "draft: to be confirmed by Stars Language School", with facts left as "to be confirmed". They need the school's legal review |

Navigation: header (with mobile menu), footer and every in-page link were crawled by a test. No dead links, no
decorative buttons. All pages carry `noindex` until launch.

## 3. Authentication features implemented

All are ✅ **functional** against Supabase Auth (local), with details in [AUTHENTICATION.md](AUTHENTICATION.md):

| Feature | Notes |
|---|---|
| Registration | Full name, email, password, confirmation and terms checkbox. Every field is validated on the server. Pending button state and no double submit. The duplicate-email answer is the same as for a new address. Terms version and time are recorded. No admin or instructor registration: the database grants `student` only |
| Email verification | The confirmation link lands on `/auth/confirm` and works on any device. Unconfirmed accounts cannot sign in; the sign-in page and the registration success panel can resend the link |
| Login | Generic error for wrong credentials. Returns to the requested page (same-site paths only). Signed-in users skip the login and register pages |
| Session | HttpOnly, SameSite=Lax cookies; refreshed by `proxy.ts`; persists across reloads (tested) |
| Logout | This device, or everywhere (profile page) |
| Password recovery | Request page (neutral answer), emailed link, reset page with validation; other sessions are signed out |
| Change password | Current password required; other devices signed out |
| Protected routes | The proxy redirects visitors, and every dashboard page and action re-checks on the server (`requireStudent`). Suspended or incomplete accounts go to `/account-unavailable` |
| Rate limits | Per IP, email or user on every auth action ([AUTHENTICATION.md §3](AUTHENTICATION.md)) |

## 4. Student dashboard functionality

| Section | Status | What it shows |
|---|---|---|
| Overview | ✅ | Welcome (welcome-new-student variant after confirmation), profile summary, membership card, "continue learning" (the student's latest active enrollments), quick account actions. No invented statistics |
| My Courses | ✅ | Enrolled courses with status (in progress, completed, access ended, paused) and enrollment date. "Available to you" lists free courses and courses in the student's active plan, with Enroll. Empty state links to the catalog |
| Course and lessons | ✅ / 🟡 video | Curriculum with the student's access; lesson text read **with the student's own session**, so RLS decides; previous and next navigation. Video placeholder until Phase 5 |
| Membership | ✅ / 🟡 renewal | Current plan, status, start and end dates, days left, history. Read-only: students cannot change it. "Renew" and "Buy" arrive with payments (Phase 4) |
| Profile settings | ✅ | Full name, display name, phone (validated); profile picture (private, 2 MB, real JPEG/PNG/WebP only); email shown with confirmation status; account info (member since, terms accepted); change password; sign out everywhere. Role and status are not editable (column grants and RLS) |
| Help | ✅ | Platform help answers (from `faq_items`) and a link to contact the school |
| Navigation | ✅ | Sidebar from `lg`, scrollable tabs on smaller screens, sign out in both |

## 5. Database integrations

One additive migration, `20261207000100_phase2_public_site_and_students.sql` (details in
[DATABASE_DESIGN.md §11](DATABASE_DESIGN.md)):

**New columns**

- Courses: objectives, requirements, duration, featured flag.
- Plans: benefits.
- Profiles: terms acceptance, plus an own-folder avatar rule.

**New tables:** `faq_items`, `contact_messages`, `private.rate_limits`.

**New functions**

- `search_published_courses` (caller's RLS applies).
- `my_course_access` (caller only).
- `enroll_in_course` (the only way a student enrolls; eligibility re-checked in the database; safe on double click).
- `consume_rate_limit` (secret key only).

**Storage:** a private `avatars` bucket (own folder, signed URLs) and a public `course-media` bucket (admins write).

**Content settings:** null keys for the school's texts and contact details. Nothing is invented.

| Operation the brief asked for | Implementation |
|---|---|
| Registration, authentication | Supabase Auth through Server Actions; profile and role created by the Phase 1 trigger (now also records terms) |
| Profile retrieval and updates | User client (RLS), column-level grants stop role and status changes |
| Course discovery, detail, category filter | Cookie-less public client, cached 60 s (public data only); search not cached |
| Membership plans | Public, active plans from the database; prices formatted from minor units |
| Enrollments, membership status | User client; RLS returns only the student's own rows (tested with two students) |

**Typed access.** `src/types/database.ts` is generated from the schema.

**Error handling.** Database errors map to fixed, non-technical sentences. The privileged client is used only on
the server, and only for the contact form insert and rate-limit counters.

## 6. Design improvements

- **Typography.** Self-hosted Inter (interface) and Fraunces (headings) with Ethiopic fallbacks. These are
  placeholders until the school supplies its own.
- **Tokens and components.** Extended token set (soft and strong colour steps, three elevation levels, focus ring),
  all still in one swappable `:root` block. Reusable primitives: button, field, password input, card, badge, alert,
  avatar, empty state, skeleton, pagination, breadcrumbs, flash notices.
- **Course card system.** Cover with a generated gradient when no image exists, level and price badges, instructor
  and lesson count.
- **States.** Every list has loading, empty and error states. Forms show pending, error and success states with
  focus management.
- **Motion.** Subtle hover lifts and entrance fades. All motion respects `prefers-reduced-motion`.
- **No invented branding.** There is no logo; a text wordmark with the school's name stands in for it. No stock
  photographs or invented imagery; the home hero uses an abstract composition of real catalog data. Eagle Labs
  credit is off by default.

**Not in Phase 2:** dark mode, decided against for now (see [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)).

## 7. Responsive design results

- **Automated (`responsive.spec.ts`).** Every public page at 375 px (phone), 768 px (tablet) and 1440 px (desktop),
  and the student area at all three sizes: **no horizontal scrolling anywhere** (5/5).
- **Mobile menu.** Opens, closes with Escape (focus returns to the button) and navigates (tested).
- **Bug fixed.** On phones, long emails or titles inside grid cards widened the dashboard by 129 px. Every
  responsive grid now starts from `grid-cols-1`.
- **Visual review.** Screenshots of every page at phone and desktop sizes were reviewed. Fixed during the review:
  the hero card overlap, empty space beside the course header, and a status badge stretching full width.
- **Performance.** Production build, phone viewport, measured locally (no network throttling):

  | Page | JS | Total (gzip) |
  |---|---|---|
  | Every public page | about 156 KB (mostly the React/Next runtime) | 268–285 KB |
  | Fonts (included in the total) | | 85 KB |

  Other optimisations:

  - Images go through `next/image` (lazy, sized, quality 75). Only the project's own Storage bucket is allowed.
  - Pages are server-rendered. Public data is cached for 60 seconds; personal data is never cached.
  - Client JavaScript is used only for interactive forms, the mobile menu and notices.

## 8. Security checks

| Check | Result |
|---|---|
| Visitors cannot open dashboard pages | ✅ Redirected to sign in (e2e), and re-checked on the server |
| Students cannot see other students' data | ✅ Two-student isolation test (e2e) plus RLS tests (database) |
| Students cannot change their role or status | ✅ Database tests (role grant refused; column grants) |
| Locked lesson text never reaches visitors | ✅ e2e checks the HTML; RLS decides with the student's session |
| No video identifiers exposed | ✅ A sentinel video was linked to lessons: neither its provider UID nor its id appears in any page's HTML or RSC payload (only "has video") |
| Enrollment only when eligible | ✅ `enroll_in_course` re-checks; membership courses refused without an active plan (e2e + DB) |
| No open redirects | ✅ Unit + e2e |
| No account enumeration | ✅ Duplicate registration, recovery and resend give identical answers (e2e) |
| Uploads | ✅ Type sniffed from the file's bytes (a renamed text file is refused, e2e), 2 MB limit, private bucket, own folder only (DB) |
| Contact form abuse | ✅ Validation, honeypot (bot submissions silently dropped, e2e), rate limit |
| Secrets | ✅ Scan of all 190+ tracked and new files: no keys, tokens or passwords. `.env.local` and `supabase/local/.env` are git-ignored. The secret key is only in `server-only` modules, and client components import only Server Actions |
| Security headers | ✅ CSP, `frame-ancestors 'none'`, nosniff, referrer and permissions policies served |
| Cookies | ✅ Session cookies are HttpOnly and SameSite=Lax (e2e) |

## 9. Tests performed

| Suite | Command | Count | Covers |
|---|---|---|---|
| Unit (Vitest) | `npm run test` | 65 | Permissions, lesson access, membership state, course call-to-action logic, validation (passwords, redirects, images), formatting, settings parsing, curriculum building (no video id leak), rate-limit keys, schema vocabulary sync |
| Database | `npm run test:db` | 143 | Every migration applied to a throw-away PostgreSQL; RLS and grants for every role; enrollment rules; FAQ, contact messages, rate limits, storage policies; new constraints |
| Browser (Playwright) | `npm run test:e2e` | 39 | **Auth (8):** registration validation, full register → email → confirm → sign out → sign in flow, unconfirmed account and resend, duplicate email, password recovery by email, safe return path, invalid link, protected routes. **Learning (4):** previews and locks, free enrollment, membership-only courses, isolation. **Profile (3):** details, picture, password change. **Public (4):** headings and link crawl, search, filter and empty state, plans from the database, contact form. **Accessibility (15):** axe WCAG 2.0/2.1 A and AA on 13 public and auth pages and the student area, plus keyboard skip link and focus. **Responsive (5)** |
| Build | `npm run build` | — | Production build of all 27 routes |

The final run was made after deleting the local stack and rebuilding it from the migrations alone. Emails were read
from the local inbox (Mailpit). The browser suite refuses to run against anything but `localhost`.

Not performed:

- Real phones and tablets, Safari and Firefox (Chromium emulation only).
- Manual screen-reader pass.
- Load testing.
- Tests against a hosted Supabase project.

## 10. Files created (132)

| Area | Files | Names |
|---|---|---|
| `docs` | 2 | `AUTHENTICATION.md`, `PHASE_2_REPORT.md` |
| `(root)` | 1 | `playwright.config.ts` |
| `scripts` | 1 | `local-stack.sh` |
| `src/app/(auth)` | 7 | `account-unavailable/page.tsx`, `auth/confirm/route.ts`, `forgot-password/page.tsx`, `layout.tsx`, `login/page.tsx`, `register/page.tsx`, `reset-password/page.tsx` |
| `src/app/(public)` | 16 | `about/page.tsx`, `contact/page.tsx`, `courses/(catalog)/loading.tsx`, `courses/(catalog)/page.tsx`, `courses/[slug]/lessons/[lessonSlug]/page.tsx`, `courses/[slug]/page.tsx`, `error.tsx`, `faq/page.tsx`, `instructors/[slug]/page.tsx`, `instructors/page.tsx`, `layout.tsx`, `membership/[code]/page.tsx`, `membership/page.tsx`, `page.tsx`, `privacy/page.tsx`, `terms/page.tsx` |
| `src/app/(student)` | 8 | `dashboard/courses/[slug]/lessons/[lessonSlug]/page.tsx`, `dashboard/courses/[slug]/page.tsx`, `dashboard/courses/page.tsx`, `dashboard/help/page.tsx`, `dashboard/layout.tsx`, `dashboard/membership/page.tsx`, `dashboard/page.tsx`, `dashboard/profile/page.tsx` |
| `src/app` | 5 | `fonts.ts`, `fonts/LICENSE-Fraunces.txt`, `fonts/LICENSE-Inter.txt`, `fonts/fraunces-latin-wght.woff2`, `fonts/inter-latin-wght.woff2` |
| `src/components/auth` | 6 | `auth-card.tsx`, `forgot-password-form.tsx`, `login-form.tsx`, `register-form.tsx`, `resend-confirmation-form.tsx`, `reset-password-form.tsx` |
| `src/components/course` | 9 | `access-panel.tsx`, `category-filter.tsx`, `course-card.tsx`, `course-cover.tsx`, `course-search.tsx`, `curriculum.tsx`, `enroll-form.tsx`, `instructor-card.tsx`, `video-placeholder.tsx` |
| `src/components/dashboard` | 5 | `dashboard-nav.tsx`, `enrollment-status.tsx`, `membership-status.tsx`, `nav.ts`, `profile-forms.tsx` |
| `src/components/forms` | 1 | `contact-form.tsx` |
| `src/components/layout` | 7 | `flash-notice.tsx`, `mobile-nav.tsx`, `nav-items.ts`, `nav-link.tsx`, `site-footer.tsx`, `site-header.tsx`, `wordmark.tsx` |
| `src/components/site` | 7 | `category-grid.tsx`, `contact-details.tsx`, `faq-list.tsx`, `learning-journey.tsx`, `legal-document.tsx`, `payment-notice.tsx`, `plan-card.tsx` |
| `src/components/ui` | 16 | `alert.tsx`, `avatar.tsx`, `badge.tsx`, `breadcrumbs.tsx`, `button.tsx`, `card.tsx`, `empty-state.tsx`, `field.tsx`, `icons.tsx`, `pagination.tsx`, `password-input.tsx`, `pending-content.tsx`, `section.tsx`, `skeleton.tsx`, `submit-button.tsx`, `text-blocks.tsx` |
| `src/config` | 1 | `legal.ts` |
| `src/lib` | 9 | `access/course-cta.ts`, `access/membership.ts`, `storage.ts`, `supabase/cookie-options.ts`, `supabase/public.ts`, `utils/cn.ts`, `utils/format.ts`, `validation/auth.ts`, `validation/image.ts` |
| `src/proxy.ts` | 1 | `src/proxy.ts` |
| `src/server` | 13 | `actions/account.ts`, `actions/auth.ts`, `actions/contact.ts`, `actions/enroll.ts`, `actions/form-state.ts`, `auth/session.ts`, `course-viewer.ts`, `db/cache.ts`, `db/catalog.ts`, `db/plans.ts`, `db/site.ts`, `db/student.ts`, `security/rate-limit.ts` |
| `src/types` | 1 | `database.ts` |
| `supabase/local` | 4 | `demo-data.sql`, `docker-compose.yml`, `gateway.mjs`, `roles.sql` |
| `supabase/migrations` | 1 | `20261207000100_phase2_public_site_and_students.sql` |
| `supabase/templates` | 3 | `confirmation.html`, `email-change.html`, `recovery.html` |
| `tests` | 8 | `e2e/accessibility.spec.ts`, `e2e/auth.spec.ts`, `e2e/helpers.ts`, `e2e/learning.spec.ts`, `e2e/profile.spec.ts`, `e2e/public.spec.ts`, `e2e/responsive.spec.ts`, `unit/phase2.test.ts` |

## 11. Files modified (21)

| File | Change |
|---|---|
| `.gitignore` | Ignore Playwright output |
| `CHANGELOG.md`, `README.md` | Phase 2 entry; local stack, scripts and test instructions |
| `docs/DATABASE_DESIGN.md`, `SECURITY_ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `PROJECT_STRUCTURE.md`, `ROADMAP.md` | Phase 2 sections and "Implemented" markers |
| `next.config.ts` | Image sources (project Storage only), Server Action body limit 3 MB |
| `package.json`, `package-lock.json` | Scripts `test:e2e`, `stack:*`; two dev dependencies |
| `src/app/globals.css` | Extended tokens, focus ring, motion |
| `src/app/layout.tsx`, `src/app/not-found.tsx` | Self-hosted fonts and site metadata; branded 404 page |
| `src/config/brand.ts` | `timeZone` (configurable) |
| `src/lib/supabase/admin.ts`, `server.ts` | Shared cookie options; typed clients |
| `src/types/domain.ts` | Contact message statuses |
| `supabase/tests/00_supabase_stub.sql`, `rls_test.sql` | Storage stand-in; 58 new checks |
| `tests/unit/foundation.test.ts` | Vocabulary sync for the new table |

Removed:

- `src/app/page.tsx`, the temporary foundation page, replaced by `(public)/page.tsx`.
- Five `.gitkeep` placeholders in folders that now have code.

## 12. Dependencies added

| Package | Version | Type | Why |
|---|---|---|---|
| `@playwright/test` | 1.63.0 (exact) | dev | Browser tests |
| `@axe-core/playwright` | 4.14.1 (exact) | dev | Automated accessibility checks |

No runtime dependencies were added. The Supabase services for local development run from Docker images (not npm
packages).

## 13. Remaining issues

**Needs the school (content and decisions)**

1. **Brand and content.** Logo, colours, typography, imagery, homepage and About texts, contact details and social
   links have not been supplied. Placeholders show while `site.show_content_placeholders` is on, which must be
   turned **off** before launch.
2. **Legal pages.** These are drafts (`LEGAL_STATUS = 'draft'`) and need legal review and approval. Then set the
   version in `src/config/legal.ts`.
3. **FAQ.** The 7 seeded platform answers need the school's review. School-specific questions (refunds, levels,
   schedules) are for the school to add.
4. **Catalog.** Courses, plans and instructors will be entered through the Phase 3 admin dashboard. The demo data
   exists only in the local stack.

**Needs a hosted project (with permission)**

5. **No staging Supabase project yet** (the owner chose to wait). Setting one up is now scripted and rehearsed:
   see the addendum and [GO_LIVE_RUNBOOK.md](GO_LIVE_RUNBOOK.md).
6. **Supabase per-IP auth limits.** These see the app server's IP, not each student's. Review before launch; the
   app's own limits use the real client IP.
7. **CAPTCHA** is not configured (planned before launch).

**Known limitations, accepted for now**

8. **Rate limits fail open** if the database is unreachable, deliberately. The client IP header must be set by the
   host: Vercel does this, and any other proxy must too.
9. **Email change is display-only** ("contact the school"). The confirmation email always lands on the dashboard; a
   `next` given at registration is not carried through the template.
10. **`lessons.video_id`** (an internal reference, not the Cloudflare UID) is readable through the Data API for
    published lessons. The UID itself is staff-only. Consider hiding the column in Phase 5.
11. **Lesson text** is plain paragraphs; Markdown rendering comes with the Phase 3 editor.
12. **"Continue learning"** shows the latest enrollments; true "recently accessed" needs lesson progress (Phase 5).
13. **Contact messages** are stored, but there is no inbox screen or email alert to the school until Phase 3.

**Housekeeping**

14. **`AGENTS.md`** is a file that Next.js 16.5's `next dev` writes into the project root. Resolved: it is committed
    (the owner left the choice to Eagle Labs) with a section of project rules for AI coding assistants; `next dev`
    keeps that section.
15. **Dev overlay "1 Issue".** On some dashboard pages, during browser tests, the Next.js dev overlay counts a
    hydration notice caused by Playwright adding `caret-color: transparent` to inputs. It is not an application
    issue, and a normal browser shows no console errors or warnings.

## 14. Features intentionally postponed

| Phase | Feature | What exists now |
|---|---|---|
| 3 | Admin dashboard, content management (courses, lessons, plans, FAQ, settings, branding), instructor dashboard, contact inbox, Markdown lessons, instant cache refresh on edits | Schema, RLS and settings keys ready; public pages read them |
| 4 | Chapa / Telebirr payments, checkout, subscription activation, renewals, single-course purchase, payment history and receipts | Plan selection page with a clear "payment later" notice; prices from the database; no simulated purchase |
| 5 | Cloudflare Stream playback, video thumbnails, progress and resume, watch history, notifications (in-app and email) | Labelled video placeholder; "has video" marker; locked-content interface |
| 6 | CAPTCHA, CI, monitoring, cross-browser and real-device testing, manual accessibility audit, deployment | Test suites ready to run in CI |

## 15. Readiness assessment for Phase 3

**Ready.** Phase 3 builds on solid ground:

- **Data model.** The admin-only policies and audit triggers from Phase 1 are tested, and the Phase 2 tables
  (`faq_items`, `contact_messages`) already have admin policies.
- **Building blocks.** UI primitives, form patterns (Server Action + zod + `useActionState`) and the session
  helpers carry straight over to admin screens. An admin guard can mirror `requireStudent`.
- **Cache refresh.** Public data is cached with tags (`catalog`, `plans`, `site`), so admin edits only need a
  `revalidateTag()` call to appear immediately.
- **Tests.** Every flow is covered by repeatable tests that run locally from a clean database.

**Before or early in Phase 3:**

1. Your review and approval of Phase 2.
2. ~~Permission to push `phase-2-public-website`~~ (given and done, 7 December 2026).
3. When to create the staging Supabase project (needed to test with real email delivery); it is a 30-minute,
   scripted job ([GO_LIVE_RUNBOOK.md](GO_LIVE_RUNBOOK.md)).
4. The school's brand assets and content when available.
5. A decision on admin MFA (Phase 1 report decision list).

---

## Phase 2 completion checklist

Marked ✅ only where tested in this phase.

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Phase 1 architecture reviewed | ✅ | Audit at the start of Phase 2; architecture preserved |
| 2 | Public homepage completed | ✅ | Built; link crawl, axe, responsive tests. School texts are placeholders until supplied |
| 3 | About page completed | ✅ | Built with configurable sections; tested. Content awaits the school |
| 4 | Courses page completed | ✅ | e2e search, filter and empty state |
| 5 | Individual course pages completed | ✅ | e2e previews, locks, enrollment; 404 for drafts |
| 6 | Membership plans page completed | ✅ | e2e: prices from the database, no simulated purchase |
| 7 | FAQ page completed | ✅ | Link crawl + axe; data from `faq_items` |
| 8 | Contact page completed | ✅ | e2e: validation, stored message, bot ignored |
| 9 | Legal pages completed | ✅ (as drafts) | Pages built and tested; **text needs the school's legal approval** |
| 10 | Registration functional | ✅ | e2e full flow + validation + duplicate |
| 11 | Login functional | ✅ | e2e, including wrong password and safe return path |
| 12 | Email verification handled | ✅ | e2e via the local inbox; unconfirmed + resend |
| 13 | Password recovery functional | ✅ | e2e request → email → reset → sign in |
| 14 | Session management functional | ✅ | e2e: HttpOnly cookies, reload persistence, sign out, sign out of other devices |
| 15 | Protected dashboard routes implemented | ✅ | e2e redirect + server-side checks |
| 16 | Student dashboard completed | ✅ | e2e + axe + responsive |
| 17 | My Courses section functional | ✅ | e2e enroll, list, isolation |
| 18 | Membership overview functional | ✅ | e2e with a granted membership (local test data) |
| 19 | Profile settings functional | ✅ | e2e details, picture, password |
| 20 | Course search functional | ✅ | e2e |
| 21 | Course filtering functional | ✅ | e2e |
| 22 | Mobile responsiveness verified | ✅ | Automated at 375/768/1440 px + screenshot review (no real devices yet) |
| 23 | Accessibility reviewed | ✅ (automated) | axe on every page + keyboard tests; manual screen-reader pass pending (Phase 6) |
| 24 | Database integration tested | ✅ | 143 database checks + e2e against the local stack |
| 25 | Security checks completed | ✅ | §8 |
| 26 | No fake functionality | ✅ | No simulated payments, video or statistics; placeholders are labelled |
| 27 | No unauthorized deployment | ✅ | Nothing deployed |
| 28 | No unauthorized GitHub push | ✅ | Pushed only after the owner's explicit permission (7 December 2026) |

---

## Addendum (7 December 2026): hosted Supabase readiness

After the report, the owner gave permission to push the branch (done), asked to wait on the staging project but to
make opening it require as little work as possible, and left the `AGENTS.md` decision to Eagle Labs.

**Added**

- `supabase/config.jsonc`: the auth and API settings this repository manages, validated with the Supabase CLI. SMTP,
  CAPTCHA and rate limits deliberately stay in the dashboard.
- `supabase/environments/*.conf`: the project ref and website address per environment.
- `npm run hosted -- doctor | plan | apply | verify | drift | env | rehearse`.
- `scripts/verify-supabase.mjs` (42 security checks).
- [GO_LIVE_RUNBOOK.md](GO_LIVE_RUNBOOK.md).

**Tested, without touching any hosted project**

| Test | Result |
|---|---|
| Rehearsal | The Supabase CLI (3.5.0) applied all four migrations to a fresh local stack (`rehearse`). The history matched, 42/42 checks passed, the drift check found no difference, and the browser suite passed 39/39 on that database |
| Negative tests: `verify` | Deliberately broke a local database (visitor read access to profiles and locked lessons, visitor writes to contact messages, the rate-limit function opened to visitors, the avatars bucket made public). Every break was reported, and the probes stored nothing |
| Negative tests: `drift` | Detected an added column and a permissive policy |
| Script guard rails | Empty or invalid environment files, path tricks, missing login, a pooler URL for another project, uncommitted SQL, non-interactive `apply`: each stops before doing anything |

**Found while testing**

- **Storage code flicker.** The storage service (v1.103) sometimes answers "no such file" instead of "no such bucket"
  for a missing file in the private avatars bucket. An existing private file was never served in 150 attempts, so
  this is not a leak, and the check now tolerates the flicker.
- **IPv6.** Without a login, the CLI tries a direct IPv6 database connection. `plan` and `apply` now require a
  login first, and the runbook gives the IPv4 pooler fallback.

**Not verifiable until a project exists:** the exact `config diff` output against a real project, and email
delivery through the school's SMTP.

*Stars Language School owns the platform and its brand. Eagle Labs is the development partner.*
