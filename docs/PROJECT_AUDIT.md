# Project Audit: Stars Language School Digital Learning Platform

| | |
|---|---|
| **Client** | Stars Language School (platform owner and brand) |
| **Developer** | Eagle Labs (architecture, engineering, security, delivery) |
| **Phase** | 1, Foundation & Architecture |
| **Audit date** | 5 December 2026 |
| **Auditor** | Eagle Labs engineering |

> **Summary.** The "subscription bot", reported as about 60% complete, is a 127-line Telegram prototype. It
> has **no payment integration**: its "Buy Access" button grants paid access to anyone who presses it. It is
> useful as a record of the intended workflow and nothing more. The `stars-language-school` repository was
> **empty**. The Eagle Labs Academy codebase (`eagle-labs-academy`) is far more valuable to this project: it
> already implements, tests and documents server-side Chapa verification, idempotent webhook handling,
> Telebirr receipt checking, enrollment-based access control and audit logging. Its **logic and lessons**
> are reused here. Its code is not copied as-is, because it uses a different stack (Express/EJS with its own
> auth, versus Next.js with Supabase Auth and RLS). Two exposed credentials were found in Eagle Labs
> repositories and need rotating (§6).

---

## 1. Scope and method

The task asked for an audit of "the existing project and the original bot". The development session was opened
on a repository that turned out to belong to a different client, so every repository on the Eagle Labs GitHub
account was checked to find the real starting point for Stars Language School:

| Repository | What it is | Relevance to this project | How it was inspected |
|---|---|---|---|
| `wondwossencaleb7575/stars-language-school` | **Empty** (no commits) | Target repository for this platform | Cloned; confirmed empty |
| `wondwossencaleb7575/telegram-bot` (private) | The original subscription bot | **The bot this audit was asked about** | Full read: every file and the full history (2 commits) |
| `wondwossencaleb7575/eagle-labs-academy` | Eagle Labs' own course platform (Express 5, PostgreSQL on Supabase) | **High.** Payments, enrollments, access rules, audit | Read the payment, access and schema code plus the docs |
| `wondwossencaleb7575/Exam-portal` | Eagle Labs exam platform (Express, Supabase PostgreSQL) | Medium: security and migration patterns, tests | Read the README and the security migration |
| `wondwossencaleb7575/HUMS-Portfolio` | Website for **another client** (Haramaya University Model School) | Low: Supabase RLS patterns only. **Not part of this project** | Full read |

No file in any of these repositories was modified. Nothing was pushed or deployed.

---

## 2. The original subscription bot (`telegram-bot`)

### 2.1 Directory structure and stack

```
telegram-bot/
├── bot.js          127 lines: all behaviour
├── database.js      15 lines: SQLite table
├── package.json    node-telegram-bot-api ^0.66, sqlite3 ^5.1.7
└── .gitignore      node_modules/, users.db
```

There is no frontend, API, website, tests, documentation, environment template or deployment configuration.
The history holds two commits from 31 May 2026: "Initial bot" and "add package.json".

### 2.2 Data model

```sql
CREATE TABLE users (username TEXT PRIMARY KEY, paid INTEGER DEFAULT 0, role TEXT DEFAULT 'user');
```

A local SQLite file (`users.db`) keyed by **Telegram username**.

### 2.3 Workflow inventory

| Workflow | What the code does | Status |
|---|---|---|
| `/start` menu | Sends a greeting with two inline buttons: *Buy Access*, *Check Access* | Complete (prototype) |
| **Buy Access** | Inserts the user and then **sets `paid = 1` immediately**: no price, provider, payment or verification | **Placeholder: no payment exists** |
| Check Access | Reads `paid` and replies "ACTIVE" or "FREE USER" | Complete (prototype) |
| Roles | `getRole()` compares the username with a hard-coded owner name and an `ADMINS` array (which lists the same name twice) | Partial |
| Owner `/users` | Lists every user, role and paid flag to the owner | Complete (prototype) |
| Membership expiry / renewal | None: `paid` is a permanent flag | Not started |
| Content delivery | None: there is no content | Not started |
| Payment providers (Chapa, Telebirr) | None | Not started |
| Admin management (grant, revoke, suspend) | None | Not started |

**About the "60% complete" estimate.** It is reasonable for the *conversation flow* (menu, buy, check, admin list).
Measured against what a paid membership product needs (real payment, verification, expiry, renewal, content
protection, administration, security), the bot covers well under 10%.

### 2.4 Defects and technical problems

| # | Severity | Finding |
|---|---|---|
| B1 | **Critical** | **Free paid access.** "Buy Access" sets `paid = 1` with no payment. Anyone who presses the button becomes a paying member. |
| B2 | **Critical** | **Exposed credential.** Commit `44fe7e0` contains the Telegram bot token in plain text in `bot.js`. Commit `e869796` moved it to `BOT_TOKEN`, but the token is still in the git history. **Revoke it in @BotFather.** (The value is not repeated in this report.) |
| B3 | High | **Identity by username.** Telegram usernames are optional and can be changed or re-registered by someone else, which would hand over that user's access or the owner role. The stable identifier is the numeric user ID. Users without a username fall back to `user_<chatId>`, which mixes up chat and user identity. |
| B4 | High | Roles are hard-coded in source. Granting or removing an admin needs a code change and a redeploy, and leaves no audit trail. |
| B5 | Medium | No expiry: access is permanent once granted. |
| B6 | Medium | A race condition: `INSERT OR IGNORE` and `UPDATE` run as two un-awaited statements. |
| B7 | Medium | Errors are logged with `console.log` only. There is no monitoring and the user just sees "Error ❌". |
| B8 | Low | Single-process polling with a local SQLite file. It can't scale horizontally and won't run on serverless hosting such as Vercel. |
| B9 | Low | Informal, non-branded copy in user-facing messages, including a personal nickname in the greeting. |

### 2.5 Reuse assessment

| Element | Decision | Reason |
|---|---|---|
| Product concept: *register → buy → check access → admin oversight* | **Reuse** | It is the core membership lifecycle. Implemented properly in Phases 2–4. |
| "Check Access" | **Reuse as a feature** | Becomes the dashboard's membership status card with the expiry date. |
| Owner `/users` list | **Reuse as a feature** | Becomes the admin student directory (Phase 3), with search, filters and audit. |
| Role idea (owner/admin/user) | **Redesign** | Becomes database-managed roles (`student`, `instructor`, `admin`) plus a computed subscriber status, with RLS. |
| `users` table | **Replace** | Becomes `profiles` + `user_roles` + `subscriptions` + `payments`. |
| "Buy Access" code | **Discard** | It grants access without payment. It must not survive in any form. |
| SQLite, polling bot runtime | **Discard** | Incompatible with the target stack and with serverless hosting. |
| Existing bot users | **Nothing to migrate** | The database file was never committed and none was supplied. If a live `users.db` exists, its `paid = 1` rows can't be trusted as payment evidence (because of B1). |
| Telegram as a channel | **Optional, later** | Phase 5 can add an opt-in Telegram notification channel with a **new** bot token, linked by numeric Telegram ID. |

---

## 3. Eagle Labs Academy (`eagle-labs-academy`): reusable business logic

This is Eagle Labs' own course platform, documented as complete through three phases with 113 workflow and 23
browser tests. It is written in JavaScript on Express 5 with server-rendered EJS. It uses its **own** session and
auth layer and a private PostgreSQL schema reached by a least-privilege role. The Stars platform uses Next.js with
**Supabase Auth and RLS**, so the code is **ported in design, not copied**.

| Reusable element | Where it lives | How Stars uses it |
|---|---|---|
| **Chapa client**: initialize, server-side verify, webhook signature check (HMAC-SHA256 via `x-chapa-signature` / `chapa-signature`, timing-safe compare), checkout-host allow-list (`*.chapa.co`) | `src/services/providers/chapa.js` | Ported to TypeScript in Phase 4. The verification rules (tx_ref, amount, currency and live/test mode must all match) are adopted as-is in [PAYMENT_ARCHITECTURE.md](PAYMENT_ARCHITECTURE.md). |
| **Idempotent fulfilment**: `finalize()` is safe to call from the return page, the callback and the webhook. It uses a row lock and a one-payment-per-transaction rule. | `src/services/providers/index.js` | Same pattern. Enforced in our schema by `subscription_periods.payment_id UNIQUE` and `payments.fulfilled_at`. |
| **Webhook de-duplication**: a `webhook_events` table keyed by `(provider, event_key)`, where events that errored are reprocessed on retry | `migrations/0005_business.sql`, `providers/index.js` | Adopted as `public.webhook_events`. |
| "Paid, but the application was cancelled meanwhile": record the money and **don't** grant access; flag it for refund instead | `providers/index.js` | Adopted as an explicit reconciliation case. |
| **Telebirr receipt check**: parses Ethio Telecom's public receipt page. It is not an official API, and the page answers only requests from Ethiopian networks, so it needs a relay inside Ethiopia. | `src/services/receipt-check/telebirr.js`, `docs/RECEIPT_CHECKER.md` | Optional **assisted manual review** channel (Phase 4), with administrator approval. Never fully automatic. |
| Honest Telebirr status: the merchant API is "not connected" until Ethio Telecom onboarding | `providers/index.js` | The same principle: no fake integration. See the decision in §8. |
| Enrollment-based access (`active`/`completed` only), course-scoped instructor checks | `src/services/access.js` | Re-expressed as SQL access functions and RLS (`private.has_course_access`, `private.is_instructor_of`). |
| Payment, receipt and refund tables with strict CHECK constraints and partial unique indexes | `migrations/0005_business.sql` | Informed `payments`, `payment_events` and `refunds`. |
| Audit log, settings table, rate-limit service, i18n (English/Amharic) | `src/services/*` | Patterns reused. The i18n approach is available if the client wants Amharic. |

**Licensing and ownership.** Both codebases belong to Eagle Labs. Reusing Eagle Labs' internal know-how in client
work is a business decision for Eagle Labs (listed in §8).

## 4. Exam Portal (`Exam-portal`): reusable engineering practice

- **Defence in depth on Supabase**: revoke default privileges, enable RLS on every table and use a least-privilege
  role. Adopted in `20261205000300_row_level_security.sql`.
- **Migration tests against a real, throw-away PostgreSQL**. Adopted as `scripts/test-db.sh`.
- Concurrency hardening (row locks on submit races). Applied to payment fulfilment in Phase 4.

## 5. HUMS-Portfolio: a different client

`HUMS-Portfolio` is the static website and Supabase-backed dashboard of Haramaya University Model School. It is
**not** a Stars Language School asset, and none of its content, images or branding may be used here. Its only
transferable lessons are technical:

- `is_admin()` as a `SECURITY DEFINER` helper in RLS, and protection against removing the last administrator.
  Both are re-implemented here in a non-exposed `private` schema.
- Append-only audit triggers.
- Explicit table grants, needed because newer Supabase projects no longer grant API roles access automatically.

## 6. Security findings that need action (outside this repository)

| # | Repository | Finding | Action for the repository owner |
|---|---|---|---|
| S1 | `telegram-bot` (private) | The Telegram bot token is in commit `44fe7e0` | **Revoke it in @BotFather** (`/revoke`), then issue a new one only if the bot is still needed |
| S2 | `HUMS-Portfolio` (**public**) | A Supabase database password is in commit `faf8606` (`admin.js`, inside a `postgresql://` connection string). The repository's own `UPGRADE_NOTES.md` already flags this. | **Reset that database password** in that Supabase project. It is still readable in the public history. |

Rotation is the fix. Rewriting history doesn't help once a secret has been public. Neither credential is
repeated in any Stars Language School file. Both incidents shaped the secret-handling rules in
[SECURITY_ARCHITECTURE.md §B.1](SECURITY_ARCHITECTURE.md).

## 7. Item-by-item checklist (Task 1)

| # | Item | Finding |
|---|---|---|
| 1 | Directory structure | Bot: 4 files. Target repo: empty. A new structure has been established ([PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md)). |
| 2 | Existing frontend | None for Stars. The bot UI is Telegram inline keyboards only. |
| 3 | Backend implementation | The bot's 127-line polling script. Reusable logic lives in Eagle Labs Academy. |
| 4 | Database structure | One SQLite table (`users`). Replaced by the PostgreSQL design ([DATABASE_DESIGN.md](DATABASE_DESIGN.md)). |
| 5 | Authentication | None: the identity is the Telegram username. |
| 6 | Subscription workflows | Buy/Check only, with no real payment and no expiry. |
| 7 | Payment integrations | **None in the bot.** Chapa (implemented) and Telebirr receipt checks exist in Eagle Labs Academy. |
| 8 | Existing APIs | None. |
| 9 | Environment variables | The bot uses `BOT_TOKEN` (after the leak). There is no `.env.example`, so one was created for Stars. |
| 10 | Dependencies | `node-telegram-bot-api`, `sqlite3`. Neither is carried forward. |
| 11 | Documentation | None. |
| 12 | Existing bugs | B1–B9 above, plus S1/S2. |

## 8. Recommendations

1. **Rotate the two exposed credentials (S1, S2) now.** This is independent of this project's schedule.
2. **Build the Stars platform fresh on the approved stack.** Port the proven Eagle Labs Academy payment and
   access *logic* into it. Nothing from the bot's code is carried forward.
3. **Never treat bot `paid = 1` data as payment evidence.** If bot users must be honoured, an administrator grants
   them access manually (source `admin_grant`, audited) after checking real payment records.
4. **Use the `stars-language-school` repository** as the home of this platform (this foundation is prepared for it
   on a local branch and has not been pushed). Keep other clients' code out of it.
5. **Decide early** on the Telebirr route, interface languages, plan structure and the business inputs listed in
   [PHASE_1_REPORT.md §15](PHASE_1_REPORT.md).
