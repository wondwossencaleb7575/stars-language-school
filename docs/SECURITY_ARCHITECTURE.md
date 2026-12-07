# Security Architecture

**Stars Language School's Digital Learning Platform**, developed by Eagle Labs.

- **Part A** covers authentication and authorization (Task 4).
- **Part B** is the platform-wide security baseline (Task 8).

Status: **[Implemented]** means it exists in this repository and is tested. **[Planned P*n*]** means it is built in
phase *n*.

---

# Part A: Authentication and Authorization

## A.1 Identity provider

**Supabase Auth**, email and password, issuing short-lived JWT access tokens plus rotating refresh tokens stored in
**HTTP-only cookies** through `@supabase/ssr`. Tokens never sit in `localStorage`. The app never handles password
hashes; Supabase stores them.

| Requirement | Design | Phase |
|---|---|---|
| Registration | Email, password and full name. `full_name` travels in sign-up metadata and is the **only** metadata the database reads (roles are never taken from it, tested). A trigger creates `profiles` and grants the `student` role. | **[Implemented]** (P2) |
| Email verification | Supabase "Confirm email" **on**. Unverified users can't sign in, so they get no session and no student features. Links land on `/auth/confirm` (token hash, works on any device). | **[Implemented]** locally; hosted setting in [AUTHENTICATION.md](AUTHENTICATION.md) |
| Login | `signInWithPassword` in a Server Action, then a generic error ("email or password is incorrect") with no account enumeration | **[Implemented]** |
| Password recovery | `resetPasswordForEmail` with a PKCE link to `/auth/confirm`, then a set-new-password form. Links are single-use and expire (Supabase default 1 hour). | **[Implemented]** |
| Password policy | At least 10 characters, at most 128, no composition rules (`passwordSchema`, **[Implemented]**). The same minimum is set in Supabase Auth. Supabase's leaked-password protection is enabled if the plan includes it. | **[Implemented]** (hosted setting pending) |
| Secure sessions | HTTP-only, `Secure`, `SameSite=Lax` cookies. Access token lifetime 1 hour (Supabase default), refresh-token rotation with reuse detection. `proxy.ts` refreshes the session on navigation (`getClaims`). Sign-out revokes the refresh token; changing or resetting the password signs out other sessions; "sign out everywhere" is on the profile page. | **[Implemented]** |
| Protected routes | `proxy.ts` redirects visitors away from `/dashboard`, `/instructor` and `/admin` (a convenience). **Every** page, action and route handler re-checks on the server with `supabase.auth.getUser()` (validated with the Auth server, never just the decoded cookie) and `assertCan()`. | **[Implemented]** for the student area (`requireStudent`) |
| Server-side authorization | `src/lib/auth/permissions.ts` (role-level matrix, **[Implemented]**, 11 unit tests) plus RLS (resource-level, **[Implemented]**, 85 database checks) | P1 |
| Admin MFA | Recommended: TOTP MFA required for administrators. Admin policies can additionally require `auth.jwt() ->> 'aal' = 'aal2'`. | Decision, P3 |
| Brute force | Supabase Auth's built-in rate limits on sign-in, sign-up, OTP and recovery endpoints, plus CAPTCHA (Cloudflare Turnstile or hCaptcha, both supported by Supabase Auth) on sign-up, sign-in and recovery once abuse appears or before launch | App limits **[Implemented]** (§B.6); CAPTCHA P6 |
| Account suspension | See §A.6 | DB **[Implemented]**, flow P3 |

## A.2 Roles

| # | Role | Stored? | Source of truth |
|---|---|---|---|
| 1 | **Visitor** | No | No session |
| 2 | **Registered Student** | `user_roles: student` | Granted by the sign-up trigger |
| 3 | **Active Subscriber** | **No, computed** | `subscriptions`: `status = 'active'` and `now()` inside the paid period |
| 4 | **Instructor** | `user_roles: instructor` + `instructors.profile_id` | Granted by an administrator. Course scope comes from `course_instructors`. |
| 5 | **Administrator** | `user_roles: admin` | Granted by an administrator or the bootstrap procedure (§A.7) |

A person can hold several roles; for example, an instructor can also be a student of another course. Permissions are
the union of their effective roles. **Every role is void while the account is not `active`.**

Two rules from the brief are enforced structurally:

- *A registered student doesn't automatically get paid content*: access needs a valid enrollment, and paid
  enrollments need an active subscription or a verified purchase. Tested.
- *An active subscriber doesn't automatically get administrator permissions*: subscriber status isn't a role, and
  the admin role can only be granted by an administrator. Tested.

## A.3 How authorization is enforced: three layers

| Layer | Purpose | Trust |
|---|---|---|
| 1. `proxy.ts` route guard | Fast redirects, good UX | **Not** a security boundary |
| 2. Server checks (`assertCan`, services) | Role-level permission and business rules, readable error messages | Required |
| 3. PostgreSQL RLS + grants + access functions | Row-level authority over every read and write made with a user session | **Authoritative** |

User-initiated work, administrators included, uses the **user's own session**, so layer 3 applies even if a layer-2
check is forgotten. Only trusted system jobs use the secret key (§B.1).

## A.4 Authorization matrix

✅ allowed · ⚪ own records only · 🎓 only courses they teach · 📚 only courses they're entitled to · — denied

| Capability | Visitor | Registered Student | Active Subscriber | Instructor | Administrator |
|---|---|---|---|---|---|
| Browse published catalog, plans, instructors | ✅ | ✅ | ✅ | ✅ | ✅ |
| Watch free-preview lessons | ✅ | ✅ | ✅ | ✅ | ✅ |
| Register an account | ✅ | — | — | — | — |
| View and edit own profile (name, phone, language, avatar) | — | ⚪ | ⚪ | ⚪ | ⚪ |
| Change own account status, email copy or roles | — | — | — | — | — |
| Purchase or renew a membership | — | ✅ | ✅ | ✅¹ | ✅¹ |
| View own payments, memberships, receipts | — | ⚪ | ⚪ | ⚪ | ⚪ |
| Enroll in a free course | — | ✅ | ✅ | ✅¹ | ✅¹ |
| Enroll in a course included in their plan | — | — | ✅ | — | — |
| Read paid lesson content, resources, video tokens | — | — | 📚 | 🎓 | ✅ |
| Record own learning progress | — | 📚 | 📚 | — | — |
| View own notifications, mark them read | — | ⚪ | ⚪ | ⚪ | ⚪ |
| Instructor dashboard | — | — | — | ✅ | ✅ |
| Create and edit modules, lessons and lesson content | — | — | — | 🎓 | ✅ |
| Edit own public instructor profile | — | — | — | ⚪ | ✅ |
| View enrolled students, progress, watch history | — | — | — | 🎓 | ✅ |
| Create courses, publish, set prices | — | — | — | — | ✅ |
| Manage categories, instructors, course assignments | — | — | — | — | ✅ |
| Manage plans and which courses they include | — | — | — | — | ✅ |
| Upload and manage videos | — | — | — | — (P5 decision) | ✅ |
| View all students and profiles | — | — | — | — | ✅ |
| Suspend or reinstate accounts | — | — | — | — | ✅ (via server) |
| Grant or revoke roles | — | — | — | — | ✅ (audited, last admin protected) |
| Grant or extend access manually | — | — | — | — | ✅ (`admin_grant`, audited) |
| View payments, events, webhooks; reconcile | — | — | — | — | ✅ |
| Approve manual payments, issue refunds | — | — | — | — | ✅ (via server, audited) |
| Write payment records directly | — | — | — | — | — (server flow only) |
| View and change platform settings and branding | public keys only | public keys only | public keys only | public keys only | ✅ |
| Read the audit log | — | — | — | — | ✅ (read-only for everyone) |
| Analytics | — | — | — | 🎓 | ✅ |

¹ Through their student role, like any student. Holding a staff role doesn't grant memberships.

Implementation: database rows in `20261205000300_row_level_security.sql`, role-level rows in
`src/lib/auth/permissions.ts`. The two are kept in step by tests on both sides.

## A.5 Row Level Security summary **[Implemented]**

- RLS is **enabled on all 26 tables**. API roles start with **no** privileges (`revoke all`) and receive only
  explicit grants, column-limited where a user may edit part of a row (`profiles`: 5 presentation columns;
  `notifications`: `read_at` only).
- Public catalog reads are limited to published, active rows. **Lesson outlines** are public but **lesson bodies and
  resources** sit in separate tables gated by `can_view_lesson_content()`.
- Students can **read** their memberships, enrollments, payments and refunds, and can **write none** of them.
- Admin write policies also require `granted_by` / `updated_by = auth.uid()`, so audit attribution can't be forged.
- Helper functions live in the unexposed `private` schema, so they can't be called over the Data API.
- Proven by `supabase/tests/rls_test.sql` (85 checks, including privilege escalation, IDOR, expired and suspended
  cases). A deliberately weakened policy makes the suite fail (mutation-tested).

## A.6 Account suspension

1. An administrator chooses *Suspend* with a reason (server action, `assertCan('admin.suspend_accounts')`).
2. The server, using the secret key:
   - sets `profiles.account_status = 'suspended'`, with `status_reason`, `status_changed_by` and `status_changed_at`;
   - bans the Auth user (`auth.admin.updateUserById(id, { ban_duration })`), which stops session refresh within one
     access-token lifetime;
   - writes `admin_audit_logs` (the trigger also records the status change).
3. Effect: every access function returns false at once (tested), so there is no paid content and no staff power,
   even before the token expires.

Reinstating reverses all three steps. Admins can't change `account_status` through the API directly (tested). It
goes only through this server flow, so the Auth ban and the profile state can't drift apart.

## A.7 Secure administrator provisioning

- **Bootstrap (once per environment):** the first administrator registers and verifies their email normally. An
  Eagle Labs engineer, or the client's technical owner, then runs a one-line SQL insert in the Supabase SQL editor
  (database-owner access): `insert into public.user_roles (user_id, role_code) select id, 'admin' from auth.users where email = '<verified email>';`.
  This is recorded in the audit log by trigger. Nothing in the app can create the first admin.
- **After that:** only administrators grant roles, through the admin dashboard with their own session. RLS requires
  `is_admin()` and `granted_by = auth.uid()`, the trigger audits it, and the last admin can't be removed.
- Public sign-up always creates students only. Staff are never self-registered.
- Recommended: administrators must enrol TOTP MFA (decision in the Phase 1 report).

## A.8 Role management

Grant and revoke are audited row changes on `user_roles`. Instructor onboarding means: grant the `instructor` role,
then link or create the `instructors` profile, then assign courses. Removing an instructor from a course immediately
removes their access to its drafts and students.

---

# Part B: Security Baseline

## B.1 Secret management

| Secret | Where it lives | Who can use it |
|---|---|---|
| `SUPABASE_SECRET_KEY` (formerly service role) | Vercel encrypted env vars, server only | `src/lib/supabase/admin.ts` (imports `server-only`) |
| Chapa secret key, webhook secret | Vercel env, server only | Payment service (P4) |
| Cloudflare Stream API token (scoped to Stream:Edit), signing key (JWK) | Vercel env, server only | Video service (P5) |
| `CRON_SECRET` | Vercel env | Cron route handlers |
| Supabase publishable key, Supabase URL, Stream customer code | `NEXT_PUBLIC_*` | Public by design. Protected by RLS and signed tokens, not by secrecy. |

Rules:

1. **Never commit secrets.** `.gitignore` blocks `.env*` except `.env.example`, which holds only placeholders
   **[Implemented]**. Eagle Labs has already had two secrets leak into git history
   ([PROJECT_AUDIT.md §6](PROJECT_AUDIT.md)). Phase 6 adds a secret scanner (for example gitleaks) to CI and
   GitHub secret scanning with push protection.
2. Server-only modules import `server-only`, so importing them into client code fails the build **[Implemented]**.
3. ESLint rejects any `NEXT_PUBLIC_*SECRET|SERVICE_ROLE|PRIVATE*` variable **[Implemented]**.
4. Separate keys per environment: Chapa test keys outside production, separate Supabase projects for staging and
   production.
5. Rotation: on staff departure, suspected exposure, or yearly. The procedure is documented in Phase 6.
6. Secrets are never logged, never put in error messages, never stored in `payment_events.details` or
   `webhook_events.payload`.

## B.2 Environment variables

The template is `.env.example` **[Implemented]**. Validation: `src/lib/env/public.ts` and `src/lib/env/server.ts`
parse with zod on first use **[Implemented]**. Optional integrations report "not configured" instead of failing
silently or pretending to work.

## B.3 Threats and controls

| Threat | Controls |
|---|---|
| **SQL injection** | No string-built SQL in the app: the Supabase client parameterises everything. Database functions use parameters and `search_path = ''`. Dynamic SQL is banned in migrations except for reviewed DDL. |
| **Cross-site scripting** | React escapes output by default. `dangerouslySetInnerHTML` is banned except for sanitised lesson Markdown (rendered server-side with an allow-list sanitiser, P3). CSP with `object-src 'none'`, `base-uri 'self'` **[Implemented]**, moving to nonce-based `script-src` in P6. |
| **Unauthorized access** | Three-layer authorization (§A.3), deny-by-default grants and RLS **[Implemented]** |
| **Privilege escalation** | Roles never read from user input. Column-level grants. Only admins grant roles. Suspension voids roles. All tested **[Implemented]**. |
| **Insecure direct object references (IDOR)** | RLS filters every row by ownership or entitlement whatever the requested ID. Lesson and video access is decided per lesson, never per "known video ID". UUIDs aren't guessable, but that is not relied on. **[Implemented]** |
| **Payment manipulation** | Price taken from the database, not the client. Verification server-to-server with amount, currency, reference and mode matching. The frontend success page grants nothing. Students have no write access to payments or entitlements. ([PAYMENT_ARCHITECTURE.md](PAYMENT_ARCHITECTURE.md)) |
| **Webhook replay / forgery** | Signature check (HMAC, timing-safe), `webhook_events (provider, event_key)` uniqueness, re-verification with the provider API before acting, idempotent fulfilment, timestamp tolerance for Stream signatures |
| **Credential exposure** | §B.1, plus HTTP-only cookies, no tokens in URLs (except one-time Auth links), `Referrer-Policy: strict-origin-when-cross-origin` |
| **Unauthorized video playback** | `requireSignedURLs` on every protected video, tokens issued per lesson after the access check, short expiry, allowed origins, no download links ([VIDEO_ARCHITECTURE.md](VIDEO_ARCHITECTURE.md)) |
| **Brute-force login** | Supabase Auth rate limits, CAPTCHA, generic errors, optional MFA for admins |
| **CSRF** | Server Actions require POST and check the `Origin` header (Next.js built-in). Cookies are `SameSite=Lax`. Webhooks don't use cookies. |
| **Open redirects** | `safeRedirectPath()` for `?next=` **[Implemented, tested]**. Notification links constrained by CHECK **[Implemented, tested]**. Chapa checkout URLs accepted only on `*.chapa.co`. |
| **Clickjacking** | `X-Frame-Options: DENY` and `frame-ancestors 'none'` **[Implemented, verified on a running build]** |
| **Dependency vulnerabilities** | Lockfile committed, exact versions pinned, `npm audit` (0 vulnerabilities at Phase 1), Dependabot in P6 |

## B.4 Input validation

Every Server Action, Route Handler and webhook validates input with a zod schema before any other work
(`src/lib/validation/common.ts` **[Implemented]**: UUID, slug, email normalisation, password policy, transaction
reference, internal path). Database CHECK constraints repeat critical rules as a second layer **[Implemented]**.
Uploads (P3/P5): type and size allow-lists checked server-side. Video uploads go straight to Cloudflare with a
`maxDurationSeconds` limit.

## B.5 API authorization

There is no public REST API of our own in the initial release. Route Handlers exist for webhooks (signature-checked,
no session), video playback tokens (session plus lesson check), progress heartbeats (session plus lesson check plus
rate limit) and cron jobs (`Authorization: Bearer CRON_SECRET`). The Supabase Data API is reachable with the
publishable key, but RLS limits it to exactly what the matrix allows.

## B.6 Rate limiting

| Surface | Mechanism |
|---|---|
| Auth endpoints | Supabase Auth built-in limits (configured per project) plus app limits **[Implemented]**, CAPTCHA before launch |
| Contact form, profile picture, password change, enrollment | App limits **[Implemented]** |
| Checkout start | One open checkout per user and plan (reuse within 30 minutes), plus a per-user limit |
| Video token / progress endpoints | Per-user limit (token TTL means few requests are needed) |
| Webhooks | Signature first (cheap rejection), plus de-duplication |
| Whole site | Vercel Firewall rules (rate limiting and bot protection) where the plan allows |

Implementation (decision T8, **[Implemented]** in P2): fixed-window counters in PostgreSQL
(`private.rate_limits`, `public.consume_rate_limit`, callable only with the secret key), used by
`src/server/security/rate-limit.ts`. Subjects (IP, email, user id) are SHA-256 hashed before they reach the database.
The limits fail **open** on an infrastructure error (logged), because Supabase Auth's own limits still apply and an
outage must not lock every student out. The values per action are in [AUTHENTICATION.md §3](AUTHENTICATION.md).
The client IP comes from `x-real-ip` / `x-forwarded-for`, which Vercel sets; behind any other proxy, that proxy must
overwrite these headers or the per-IP limits can be bypassed. A Redis service is only an option if traffic needs it.

## B.7 Audit logging

`admin_audit_logs` is append-only (trigger-enforced even against the secret key) **[Implemented]**. It is written
automatically for role changes, settings, plans, plan courses and account status, and by services for every other
admin action (grants, refunds, manual payment decisions, content publishing). Each entry records the actor, action,
entity, before and after, IP and user agent. Payment-specific history lives in `payment_events`, also append-only
**[Implemented]**. Retention: indefinite for financial and audit records, unless the client's legal review sets
otherwise.

## B.8 Error handling

- Users see plain, non-technical messages with no stack traces, SQL or provider responses. Next.js `error.tsx`
  boundaries per area **[Implemented]**; Server Actions map database error codes to fixed sentences.
- Server logs carry a request ID and error class, never secrets or full card or wallet data.
- Error monitoring (for example Sentry or Vercel's built-in observability) is chosen in P6 and configured to scrub
  personal data.
- Payment and webhook failures are recorded in `payment_events` / `webhook_events` for reconciliation. They are
  never swallowed.

## B.9 Security headers **[Implemented, verified]**

Set for every route in `next.config.ts` from `src/lib/security/headers.ts`. Verified on a running production build:

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob: <supabase> <stream>; font-src 'self'; connect-src 'self' <supabase> <supabase wss>;
  media-src 'self' blob: <stream>; frame-src <stream>|'none'; worker-src 'self' blob:; object-src 'none';
  base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
Strict-Transport-Security: max-age=63072000; includeSubDomains     (production only)
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Cross-Origin-Opener-Policy: same-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()
```

Phase 6 hardening: nonce-based `script-src` through `proxy.ts`, and an HSTS preload decision once the production
domain is final.

## B.10 Database policies

See Part A §A.5 and [DATABASE_DESIGN.md](DATABASE_DESIGN.md). Operational controls: production database access is
limited to named Eagle Labs and client owners. Supabase organization members need MFA. The production Data API
exposes only `public`. Backups and point-in-time recovery are enabled before launch. Restoring is rehearsed in
Phase 6.

## B.11 Privacy

The platform stores personal data (names, emails, phones, payment history, learning activity). Recommendations:
collect the minimum, publish a privacy notice before launch, use no third-party trackers by default, and support
data export and anonymisation. **Legal review is recommended** against Ethiopia's personal data protection law and
the payment providers' terms before launch.

## B.12 Phase 2 controls **[Implemented, tested]**

| Area | Control |
|---|---|
| Sessions | HttpOnly cookies only; the browser never calls Supabase Auth directly (every form is a Server Action) |
| Account enumeration | Registration, recovery and resend give the same answer whether or not the address exists |
| Redirects | `?next=` accepts only same-site paths (`safeRedirectPath`); tested against `https://…`, `//…`, `/\…` and `javascript:` (unit), and in the browser (e2e) |
| Locked content | Lesson text is read with the student's own session, so RLS (`private.can_view_lesson_content`) decides; visitors get previews only. Lesson pages never send video ids or provider UIDs to the browser (checked with a sentinel video) |
| Enrollment | Only through `enroll_in_course`, which re-checks eligibility in the database |
| Profile pictures | Private bucket, own folder only, 2 MB, type checked from the file's first bytes (not its name or declared type), random file names, signed URLs, old file deleted on replace |
| Contact form | Server-side validation, honeypot field, per-IP limit; inserted with the secret key, readable only by admins |
| Password change | Current password required; checked with a separate cookie-less client; other sessions signed out |
| Terms acceptance | Recorded at registration with the text version; not editable by the student |
| Secrets | Service key only in `server-only` modules; secret scan of every tracked and new file before commit |

