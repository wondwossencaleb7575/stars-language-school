# Authentication: how it works and how to configure Supabase

**Stars Language School: Digital Learning Platform** · developed by Eagle Labs · Phase 2

This document describes the authentication that is **implemented** in Phase 2, and the settings a hosted Supabase
project needs before it is used with this code. Nothing here has been applied to a hosted project yet: Phase 2 ran
only against the local stack (`npm run stack:up`). The settings in §2 are applied by `npm run hosted -- apply <env>`
([GO_LIVE_RUNBOOK.md](GO_LIVE_RUNBOOK.md)), except the dashboard-only ones marked below.

## 1. What is implemented

| Flow | Where | Behaviour |
|---|---|---|
| Registration | `/register`, `registerAction` | Full name, email, password, confirmation, Terms + Privacy checkbox. Validated on the server with `registerSchema` (zod). Rate limited per IP. Sends the confirmation email. Never creates administrators or instructors: the database trigger grants the `student` role only, and roles are never read from sign-up metadata (tested). |
| Duplicate email | same | The answer is identical whether or not the address exists ("check your email"), so the form cannot be used to discover accounts. No second account is created (tested). |
| Email verification | `/auth/confirm` | The email links to `/auth/confirm?token_hash=…&type=email`, verified on the server with `verifyOtp`. Works in any browser or device, not only the one that registered. Unconfirmed accounts cannot sign in; the sign-in page then offers to resend the link. |
| Sign in | `/login`, `signInAction` | `signInWithPassword` on the server. One generic error for wrong email or password. Rate limited per IP and per email (hashed). Returns to the page the student came from (`?next=`), only if it is a path on this site (no open redirect, tested). |
| Session | `@supabase/ssr` | Access and refresh tokens live in **HttpOnly** cookies set by the server, never in `localStorage`. `src/proxy.ts` refreshes the session on navigation (`getClaims`). |
| Protected pages | `requireStudent()` | Every student page and action checks the user on the server with `auth.getUser()` (validated with the Auth server) and loads the profile; suspended accounts and accounts without a profile go to `/account-unavailable`. The proxy redirect is only a convenience. |
| Forgot password | `/forgot-password` | Always answers "if an account exists, we've sent a link". Rate limited per IP and per email. |
| Reset password | `/reset-password` | Reached only through the recovery link (which signs the user in for that purpose). New password + confirmation, same policy as registration. Other sessions are signed out afterwards. |
| Change password | `/dashboard/profile` | Requires the **current** password, checked with a separate cookie-less client so the student's own session is untouched. Other devices are signed out afterwards (tested). |
| Sign out | header / sidebar | `signOut()` ends this device's session. "Sign out everywhere" on the profile page ends all sessions. |

Password policy: 10 to 128 characters, no composition rules (`passwordSchema`). The same minimum must be set in
Supabase (§2).

## 2. Hosted Supabase project settings (to do when the project is created)

Rows marked **(config)** are declared in `supabase/config.jsonc` and pushed by `npm run hosted -- apply <env>`
(Supabase CLI `config push`, which shows the diff and asks first). The others are set once in the dashboard
([GO_LIVE_RUNBOOK.md §4](GO_LIVE_RUNBOOK.md)). The local stack uses the equivalent values
(`supabase/local/docker-compose.yml`).

| Setting | Value | Why |
|---|---|---|
| Authentication → Providers → Email → **Confirm email** (config) | On | Unverified accounts get no session |
| Email → **Secure email change** (config) | On | Both addresses must confirm |
| **Minimum password length** (config) | 10 | Same as `passwordSchema` |
| Leaked password protection | On, if the plan includes it | Rejects known-breached passwords |
| **Site URL** (config) | `SITE_URL` from `supabase/environments/<env>.conf` | `{{ .SiteURL }}` in the email links |
| **Redirect URLs** (config) | `<SITE_URL>/**`, from `supabase/environments/<env>.conf` (each environment allows only its own website) | Supabase refuses links to other addresses |
| **Email templates** (config) | Pushed from `supabase/templates/confirmation.html`, `recovery.html` and `email-change.html` | They link to `/auth/confirm?token_hash=…&type=…`; the default templates use a link that only works in the same browser |
| Subjects (config) | "Confirm your email address", "Reset your password", "Confirm your new email address" | |
| **Custom SMTP** | The school's sending domain (e.g. Resend, Postmark, Amazon SES) | Supabase's built-in sender only reaches the project's team members and sends very few emails per hour |
| Email rate limit / resend gap (config: 60 s gap) | One email per address per 60 s; emails per hour in the dashboard | The local stack uses 5 s only so tests run quickly |
| JWT expiry (config) | 3600 s (default) | Short-lived access tokens; refresh tokens rotate |
| Auth rate limits | Defaults, review before launch | See §3 |
| CAPTCHA (Turnstile or hCaptcha) | Decide before launch | Supabase Auth supports both on sign-up, sign-in and recovery |

Environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`,
`NEXT_PUBLIC_SITE_URL` (see `.env.example`). The secret key is used only on the server (`server-only` imports).

## 3. Rate limits

Two layers:

1. **Supabase Auth's own limits** (per IP, on its endpoints).
2. **Application limits** (`src/server/security/rate-limit.ts`), PostgreSQL fixed windows, keyed by a SHA-256 hash of
   the IP, email or user id:

| Action | Limit |
|---|---|
| Sign in | 20 per IP and 8 per email per 10 min |
| Register | 6 per IP per hour |
| Password recovery | 6 per IP and 3 per email per hour |
| Resend confirmation | 3 per email per hour |
| Contact form | 5 per IP per hour |
| Change password | 5 per user per 15 min |
| Profile picture | 10 per user per hour |
| Enroll | 30 per user per 10 min |

The application limits **fail open** if the database cannot be reached (logged), so an outage does not lock every
student out; Supabase's limits still apply.

**Caveat for deployment.** All auth calls go from the Next.js server to Supabase, so Supabase sees the server's IP,
not the student's. On a busy day, Supabase's per-IP limits can therefore count every student together. Before
launch: review the Auth rate limits in the dashboard, and rely on the application limits (which use the real client
IP) for per-person throttling. The client IP is read from `x-real-ip` / `x-forwarded-for`, which Vercel sets; behind
another proxy, make sure that proxy overwrites these headers.

## 4. Decisions

- **Server-side only.** The browser never calls Supabase Auth directly; every form posts to a Server Action. This
  keeps tokens in HttpOnly cookies and lets the server rate limit and validate everything.
- **No account enumeration** in registration, recovery or resend: the same answer either way.
- **Terms acceptance** is recorded at registration (`profiles.terms_version`, `terms_accepted_at`), with the version
  from `src/config/legal.ts`. Students cannot change it.
- **Email change** is display-only in Phase 2: the profile page tells the student to contact the school. A
  self-service change flow (with the secure email change template) can be enabled later.
- The confirmation template sends every new student to the dashboard (`/dashboard?welcome=1`). A `next` value given
  at registration is used when Supabase signs the user in straight away (confirmation off), not by the template.
