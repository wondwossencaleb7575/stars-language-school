# System Architecture

**Stars Language School's Digital Learning Platform**, designed and built by Eagle Labs.

Status legend used across the docs: **[Implemented]** exists and is tested in this repository · **[Planned P*n*]**
is designed here and built in phase *n*.

---

## 1. Goals and constraints

| Goal | How the architecture serves it |
|---|---|
| Paid access is never granted without verified payment | Entitlements are written only by server code after server-to-server provider verification. RLS gives students no way to write them. |
| Students can't reach protected lessons without permission | Lesson content and video tokens are gated by one database function (`private.can_view_lesson_content`) used by both RLS and the server. |
| Small team, low operations burden | Managed services (Vercel, Supabase, Cloudflare Stream, Chapa). No servers to patch. One codebase. |
| Grows without rework | Catalog, plans and entitlements are separate concepts (§6). Courses, instructors, plans and categories are data, not code. |
| Brand belongs to Stars Language School | Branding is configuration (`platform_settings` + design tokens). Eagle Labs appears nowhere in student UI by default. |

Constraints: the approved stack (Next.js, TypeScript, Tailwind CSS, Supabase, Cloudflare Stream, Chapa, Telebirr,
Vercel). Students are mostly in Ethiopia and many use phones on mobile networks. Telebirr's merchant API needs
merchant onboarding.

## 2. Architecture diagram

```mermaid
flowchart LR
  subgraph Clients
    V[Visitor browser]
    S[Student browser or phone]
    I[Instructor browser]
    A[Administrator browser]
  end

  subgraph Vercel["Vercel: Next.js app (TypeScript)"]
    direction TB
    RSC[Server Components and pages<br/>public site, dashboards]
    SA[Server Actions<br/>validated mutations]
    RH[Route Handlers<br/>webhooks, video tokens, progress]
    PX[proxy.ts<br/>session refresh, route guards]
    SVC[Server services<br/>payments, video, courses,<br/>students, notifications]
    CRON[Vercel Cron<br/>expiry, reminders,<br/>reconciliation]
  end

  subgraph Supabase
    AUTH[Supabase Auth<br/>email + password, JWT]
    PG[(PostgreSQL<br/>RLS on every table)]
    ST[Storage<br/>private buckets]
  end

  subgraph Providers["External providers"]
    CH[Chapa<br/>checkout + verify API]
    TB[Telebirr<br/>merchant API after onboarding]
    CF[Cloudflare Stream<br/>upload, encode, signed playback]
    EM[Transactional email<br/>SMTP provider]
  end

  V & S & I & A -->|HTTPS| PX --> RSC
  RSC --> SA
  SA -->|user JWT, RLS applies| PG
  RSC -->|user JWT, RLS applies| PG
  SA --> SVC
  RH --> SVC
  CRON --> SVC
  SVC -->|secret key, trusted jobs only| PG
  S & A -->|sign up, sign in, reset| AUTH
  AUTH --- PG
  SVC --> ST
  SVC -->|initialize, verify| CH
  CH -->|signed webhook| RH
  SVC -.->|planned| TB
  TB -.->|notify| RH
  SVC -->|direct-upload URL, signed token| CF
  CF -->|signed webhook: video ready| RH
  S -->|playback with short-lived token| CF
  AUTH --> EM
  SVC --> EM
```

## 3. Frontend architecture [Implemented: shell · Planned P2/P3/P5: screens]

- **Next.js App Router** with **React Server Components by default**. Pages fetch on the server with the user's
  session, so protected data never goes through a public API and the browser receives rendered HTML. Client
  Components are used only for interactivity: forms, the video player and progress heartbeats.
- **Route groups** split the four audiences without affecting URLs: `(public)`, `(auth)`, `(student)/dashboard`,
  `(instructor)/instructor`, `(admin)/admin` ([PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md)).
- **Tailwind CSS v4** with semantic design tokens ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)). There is no component
  library dependency; a small set of accessible primitives lives in `src/components/ui`.
- **Mobile-first**: most students are expected on phones. Static public pages, small JavaScript bundles and no
  external font requests.
- **Server Actions** for mutations (enroll, update profile, start checkout, admin edits). Each validates input with
  zod and re-checks permissions on the server.

## 4. Backend architecture

| Layer | Responsibility | Where |
|---|---|---|
| Route guards | Redirect visitors away from dashboards and refresh sessions. This is a convenience, never the security boundary. | `src/proxy.ts` [Planned P2] |
| Server Actions / Route Handlers | Input validation, permission checks (`assertCan`), calls into services | `src/app/**` |
| Services | Business rules: checkout, verification, fulfilment, upload, token issuance, notifications | `src/server/services/*` [Planned P2–P5] |
| Data access | Typed queries through the Supabase client **as the user** (RLS applies) or, for trusted system jobs only, the admin client | `src/lib/supabase/*` [Implemented] |
| Database | Constraints, RLS, access functions and triggers as the final authority | `supabase/migrations/*` [Implemented] |

**Two Supabase clients, two trust levels.**

1. `createSupabaseServerClient()` uses the publishable key plus the user's session cookie. **Every user-initiated
   read and write**, administrators included, goes through it, so RLS enforces the authorization matrix even if an
   application check is missed.
2. `createSupabaseAdminClient()` uses the secret key and bypasses RLS. It is used **only** for verified payment
   fulfilment, signed webhooks, cron jobs and Auth admin operations (suspension bans, provisioning). Each such
   action writes an audit record.

## 5. Data architecture

PostgreSQL on Supabase with 26 tables in five areas: identity, catalog, memberships and payments, learning activity,
and notifications, audit and settings. The full design is in [DATABASE_DESIGN.md](DATABASE_DESIGN.md).
Money is stored as integer minor units. History tables (`payment_events`, `admin_audit_logs`) are append-only.
Media lives in Cloudflare Stream (video) and private Supabase Storage buckets (documents, images), never in the
database.

## 6. Core domain model: Students → Memberships → Enrollments → Courses → Lessons → Videos

```mermaid
flowchart LR
  P[Profile<br/>registered student] -->|buys| SUB[Subscription<br/>plan + paid period]
  SUB -->|entitles enrollment in| PC[Plan courses]
  P -->|enrolls| E[Course enrollment<br/>source: free, subscription,<br/>purchase, admin_grant]
  E --> C[Course]
  PC --> C
  C --> L[Lesson<br/>outline is public]
  L --> LC[Lesson content<br/>protected]
  L --> VID[Video<br/>Cloudflare Stream UID]
```

Three separate facts decide access, and none implies the others:

1. **Registered** (`profiles`) grants no paid content.
2. **Subscribed** (`subscriptions` with `status = 'active'` and `now()` inside the paid period) *entitles* the
   student to enroll in the plan's courses.
3. **Enrolled** (`course_enrollments`) links the student to one course. Its validity is re-derived from its source
   every time: the subscription is still current and the plan still includes the course; or the course is still
   free; or the purchase or grant hasn't expired.

A subscriber is therefore not enrolled in every course, and removing a course from a plan or letting a membership
lapse ends access immediately, without any batch job. This is proven by tests in `supabase/tests/rls_test.sql`.

## 7. Authentication and authorization

Supabase Auth (email + password, email verification, password recovery) issues JWTs. Five platform roles exist:
**visitor** (no session), **registered student**, **active subscriber**, **instructor** and **administrator**. Only
`student`, `instructor` and `admin` are stored (`user_roles`). *Visitor* is the absence of a session and
*subscriber* is computed live, so it can't go stale. Authorization is enforced three times: route guards (UX),
server permission checks (`src/lib/auth/permissions.ts`) and RLS (authoritative). Details are in
[SECURITY_ARCHITECTURE.md](SECURITY_ARCHITECTURE.md).

## 8. Membership lifecycle

```mermaid
stateDiagram-v2
  [*] --> Registered: sign up + verify email
  Registered --> CheckoutStarted: choose plan
  CheckoutStarted --> Registered: payment failed, cancelled or expired
  CheckoutStarted --> Active: provider verified server-side
  Active --> Active: renewal verified, period extended
  Active --> Expired: period end passes
  Expired --> Active: renewal verified
  Active --> Suspended: administrator action
  Suspended --> Active: administrator reinstates
  Active --> Cancelled: administrator revokes or refund
  Expired --> [*]
  Cancelled --> [*]
```

- **Activation** happens only after server-side verification ([PAYMENT_ARCHITECTURE.md](PAYMENT_ARCHITECTURE.md)).
- **Renewal** is manual by default (no assumption of provider-side recurring billing). It extends from
  `max(now, current_period_end)`, so renewing early never loses paid days.
- **Expiry** is enforced at read time by comparing timestamps. A daily cron job also sets `status = 'expired'`
  for reporting and sends reminders before and after the end date.

## 9. Payment processing (summary)

Server-created checkout (the amount comes from the plan, never the browser), then Chapa hosted checkout, then
**server-to-server verification** triggered by the return page, the callback or the webhook, whichever comes first.
Fulfilment is idempotent and runs in one database transaction. Telebirr is offered through Chapa's checkout, via
the direct merchant API once Stars Language School completes Ethio Telecom onboarding, or via administrator-reviewed
manual submission (decision pending). Full design: [PAYMENT_ARCHITECTURE.md](PAYMENT_ARCHITECTURE.md).

## 10. Video infrastructure (summary)

Administrators upload straight from the browser to Cloudflare Stream using one-time direct-upload URLs. Videos
require signed URLs. A student's player receives a **short-lived signed token** only after the server confirms lesson
access. The Stream signing key never leaves the server. Full design: [VIDEO_ARCHITECTURE.md](VIDEO_ARCHITECTURE.md).

## 11. Course and content management [Planned P3]

Administrators create categories, courses, modules and lessons, assign instructors, attach videos and resources,
publish, and set which plans include which courses. Instructors prepare and edit content of **their assigned
courses only**. Publishing and pricing are administrator-only (enforced by RLS). Drafts are invisible to students.

## 12. Student management [Planned P3]

Student directory with search and filters (subscribed, expired, enrolled in course X), profile view, membership and
payment history, manual access grants and extensions (audited, source `admin_grant`), and suspension. Suspension
updates `profiles.account_status`, bans the Auth user so existing sessions stop refreshing, and writes an audit row.

## 13. Administrative management [Planned P3/P4]

Admin dashboard modules: overview metrics, students, courses and lessons, instructors, plans, payments and
reconciliation, manual payment review (if enabled), videos, notifications, settings and branding, roles, audit
log. Every admin mutation goes through the admin's own session, so RLS applies, and is audited by trigger or
service.

## 14. Notifications [Planned P5]

- **In-app**: `notifications` table, read by the student dashboard. Students may only mark their own as read.
- **Email**: Auth emails (verification, reset) through Supabase Auth with a custom SMTP sender for production.
  Transactional emails (payment receipt, membership activated, expiring soon, expired) come from a server
  service with a provider chosen in Phase 5.
- **Optional later**: Telegram or SMS channels, opt-in only.
- Triggers: payment verified, membership expiring in N days, expired, new lesson in an enrolled course, admin
  announcement.

## 15. Analytics [Planned P3/P5]

Phase 3 covers operational metrics straight from SQL: registrations, active subscribers, revenue by plan and period,
renewals, expirations and enrollments per course. Phase 5 adds learning analytics from `learning_progress` and
`video_watch_history` (completion rates, drop-off lessons, watch time). Instructors see only their courses. Privacy:
no third-party trackers by default. Any web analytics tool must be cookieless and approved by the client.

## 16. Scalability and future expansion

| Future need | Already supported by | Extension when needed |
|---|---|---|
| Multiple courses and categories | `courses`, `course_categories` (hierarchical) | none |
| Multiple instructors per course | `course_instructors` (lead/assistant) | none |
| Different membership plans | `subscription_plans` + `plan_courses` / `grants_all_courses` | Plan tiers via `platform_settings` or a `plan_features` table |
| Course-specific permissions | Enrollment-based access, course-scoped instructor policies | none |
| Individual course purchases | `courses.purchase_price_minor`, `payments.purpose = 'course_purchase'`, enrollment source `purchase` | Enable in Phase 4 if the school wants it |
| Learning progress | `learning_progress`, `video_watch_history` | Quizzes and assignments as new tables keyed by lesson |
| Multiple student groups / cohorts | (not in the initial release) | `student_groups`, `group_members` and `group_courses` tables. Access functions gain one more `or` branch, with no change to existing tables. |
| Live classes, certificates | (not in the initial release) | New modules, following the Eagle Labs Academy designs |
| Multiple languages for the UI | `profiles.preferred_locale`, `brand.defaultLocale` | Message catalogs (decision pending) |

Performance headroom: all access checks are indexed lookups. Public pages are static or cached. Video bandwidth is
offloaded to Cloudflare. The expected scale (thousands of students) is well within a single Supabase project.

**Deliberately not done (to avoid overengineering):** microservices, a separate API server, GraphQL, event buses,
multi-tenancy and DRM. Each is either unnecessary at this scale or a major cost decision.

## 17. Environments and deployment [Planned P6]

| Environment | Hosting | Database | Payments |
|---|---|---|---|
| Local | `next dev` | Supabase CLI local stack (Docker) or a dedicated dev project | Chapa test keys |
| Preview | Vercel preview deployments | **Separate** staging Supabase project | Chapa test keys |
| Production | Vercel production (Pro plan, see risks) | Production Supabase project with backups/PITR | Live keys, after the Phase 6 security sign-off |

Migrations are applied with the Supabase CLI to staging first, then production, with a backup first
([DATABASE_DESIGN.md §8](DATABASE_DESIGN.md)). Region: the Supabase region closest to Ethiopia offered at project
creation, with Vercel functions pinned to the same region.
