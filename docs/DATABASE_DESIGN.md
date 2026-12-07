# Database Design

PostgreSQL on Supabase for **Stars Language School's Digital Learning Platform** (developed by Eagle Labs).

| Artifact | Status |
|---|---|
| `supabase/migrations/20261205000100_foundation_schema.sql`: tables, constraints, indexes | **[Implemented]** |
| `supabase/migrations/20261205000200_access_functions_and_triggers.sql`: access functions, sign-up and audit triggers | **[Implemented]** |
| `supabase/migrations/20261205000300_row_level_security.sql`: RLS policies and grants | **[Implemented]** |
| `supabase/tests/rls_test.sql`: 85 integrity and authorization checks | **[Implemented, passing]** on PostgreSQL 16 (throw-away cluster) |
| Applied to a Supabase project | **Not done.** No Supabase project was touched in Phase 1 |

---

## 1. Design principles

1. **UUID primary keys** (`gen_random_uuid()`) for every entity. History and log tables use `bigint identity`
   because they are high-volume, append-only and never referenced from URLs.
2. **The database is the last line of defence.** CHECK constraints, foreign keys, partial unique indexes and RLS
   enforce the rules even if application code has a bug.
3. **No stale entitlements.** "Is this person a subscriber?" and "may they watch this lesson?" are computed from
   source records at query time, never cached in a flag.
4. **Text plus CHECK instead of PostgreSQL ENUM types.** Values can be added later with a simple constraint swap,
   and removing a value doesn't need a type rewrite.
5. **Money in integer minor units** (`bigint`, santim for ETB) with an explicit `char(3)` currency.
6. **Financial and audit history is never deleted.** Foreign keys from payments, subscriptions and enrollments use
   `on delete restrict`. Account deletion is an anonymisation procedure (§7.4), not a cascade.
7. **Timestamps** are `timestamptz`. Every mutable table has `created_at` and `updated_at`, with `updated_at`
   maintained by trigger.
8. **No invented business data.** The only seeded rows are the three system roles and settings keys with null or
   disabled defaults.

## 2. Distinguishing the five kinds of people

| Who | How the database knows |
|---|---|
| Registered student | A `profiles` row (created by trigger on sign-up) plus `user_roles.role_code = 'student'` |
| Active subscriber | A `subscriptions` row with `status = 'active'` **and** `current_period_start <= now() < current_period_end`, computed, not stored |
| Enrolled student | A `course_enrollments` row for that course whose source is still valid (`private.has_course_access`) |
| Instructor | `user_roles.role_code = 'instructor'` **and** an `instructors` row linked by `profile_id`, plus `course_instructors` for each course they teach |
| Administrator | `user_roles.role_code = 'admin'` |
| *All staff checks* | Also require `profiles.account_status = 'active'`, so suspension revokes everything at once |

A registered student has **no** subscription row until a payment is verified. A subscriber has enrollments only in the
courses they enrolled in, not every course of their plan.

## 3. Entity relationship diagram

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1:1"
  PROFILES ||--o{ USER_ROLES : holds
  ROLES ||--o{ USER_ROLES : "assigned as"
  PROFILES |o--o| INSTRUCTORS : "may be"
  COURSE_CATEGORIES |o--o{ COURSE_CATEGORIES : parent
  COURSE_CATEGORIES |o--o{ COURSES : groups
  COURSES ||--o{ COURSE_INSTRUCTORS : "taught by"
  INSTRUCTORS ||--o{ COURSE_INSTRUCTORS : teaches
  COURSES ||--o{ COURSE_MODULES : contains
  COURSES ||--o{ LESSONS : contains
  COURSE_MODULES |o--o{ LESSONS : groups
  VIDEOS |o--o{ LESSONS : "played in"
  LESSONS ||--o| LESSON_CONTENTS : "protected body"
  LESSONS ||--o{ LESSON_RESOURCES : attachments
  SUBSCRIPTION_PLANS ||--o{ PLAN_COURSES : includes
  COURSES ||--o{ PLAN_COURSES : "included in"
  PROFILES ||--o{ SUBSCRIPTIONS : has
  SUBSCRIPTION_PLANS ||--o{ SUBSCRIPTIONS : "instance of"
  SUBSCRIPTIONS ||--o{ SUBSCRIPTION_PERIODS : "extended by"
  PAYMENTS |o--o| SUBSCRIPTION_PERIODS : "pays for"
  PROFILES ||--o{ PAYMENTS : makes
  SUBSCRIPTION_PLANS |o--o{ PAYMENTS : "bought via"
  COURSES |o--o{ PAYMENTS : "bought via"
  PAYMENTS ||--o{ PAYMENT_EVENTS : history
  PAYMENTS ||--o{ REFUNDS : refunded
  PROFILES ||--o{ COURSE_ENROLLMENTS : enrolls
  COURSES ||--o{ COURSE_ENROLLMENTS : has
  SUBSCRIPTIONS |o--o{ COURSE_ENROLLMENTS : entitles
  PAYMENTS |o--o{ COURSE_ENROLLMENTS : "purchase of"
  PROFILES ||--o{ LEARNING_PROGRESS : tracks
  LESSONS ||--o{ LEARNING_PROGRESS : "progress on"
  PROFILES ||--o{ VIDEO_WATCH_HISTORY : watches
  LESSONS ||--o{ VIDEO_WATCH_HISTORY : "watched in"
  VIDEOS ||--o{ VIDEO_WATCH_HISTORY : watched
  PROFILES ||--o{ NOTIFICATIONS : receives

  PROFILES {
    uuid id PK "= auth.users.id"
    text email "read-only copy"
    text full_name
    text account_status "active | suspended | deactivated"
  }
  SUBSCRIPTIONS {
    uuid id PK
    uuid user_id FK
    uuid plan_id FK
    text status "active | expired | cancelled | suspended"
    timestamptz current_period_start
    timestamptz current_period_end
  }
  COURSE_ENROLLMENTS {
    uuid id PK
    uuid user_id FK
    uuid course_id FK
    text source "free | subscription | purchase | admin_grant"
    uuid subscription_id FK
    text status
  }
  PAYMENTS {
    uuid id PK
    text tx_ref UK
    text provider "chapa | telebirr | manual"
    bigint amount_minor
    text status
    timestamptz verified_at
    timestamptz fulfilled_at
  }
  LESSONS {
    uuid id PK
    uuid course_id FK
    boolean is_preview
    text status
    uuid video_id FK
  }
  VIDEOS {
    uuid id PK
    text provider_uid UK "Cloudflare Stream UID"
    text status
    boolean require_signed_urls
  }
```

`ADMIN_AUDIT_LOGS` and `WEBHOOK_EVENTS` intentionally have no foreign keys, because logs must outlive the records and
accounts they mention. They are omitted from the diagram.

## 4. Complete schema

Abbreviations: **PK** primary key · **FK** foreign key · **UK** unique · *ts* `timestamptz`. All tables have RLS enabled
([SECURITY_ARCHITECTURE.md](SECURITY_ARCHITECTURE.md) §A.5).

### 4.1 Identity and access

**`roles`**: assignable roles (reference data, seeded: `student`, `instructor`, `admin`).

| Column | Type | Description |
|---|---|---|
| code | text PK | Machine name, `^[a-z][a-z_]{1,30}$` |
| name, description | text | Human labels |
| is_staff | boolean | True for instructor and admin |
| created_at | ts | |

**`profiles`**: one per Supabase Auth user, created by the `on_auth_user_created` trigger.

| Column | Type | Description |
|---|---|---|
| id | uuid PK, FK → `auth.users` (cascade) | Same id as the Auth user |
| email | text | Read-only copy of `auth.users.email` for admin search, kept in sync by trigger. Users can't edit it. |
| full_name, display_name | text | User-editable (1–120 / 1–60 characters) |
| phone | text | Optional, `^\+?[0-9 ()-]{7,20}$` |
| preferred_locale | text | Interface language (default `en`; supported languages are a pending decision) |
| avatar_path | text | Private storage object path |
| account_status | text | `active` · `suspended` · `deactivated`. Only the server (secret key) changes it. |
| status_reason, status_changed_at, status_changed_by | | Who suspended or reinstated the account, and why |
| last_seen_at | ts | Updated by the server at most once per session |
| created_at, updated_at | ts | |

**`user_roles`**: PK `(user_id, role_code)`. FKs to `profiles` (cascade) and `roles` (restrict). `granted_by` and
`granted_at` record provenance. Deleting the last `admin` row is blocked by trigger. Every change is audited by
trigger.

### 4.2 Catalog

**`instructors`**: public teaching profile, which can exist before the instructor has a login.

| Column | Type | Description |
|---|---|---|
| id | uuid PK | |
| profile_id | uuid UK, FK → profiles (set null) | Linked login, if any |
| display_name, slug (UK), bio, photo_path | | Public profile |
| is_active | boolean | Inactive instructors are hidden and lose course-staff access |

**`course_categories`**: hierarchical (`parent_id` self-FK, restrict, can't be its own parent). Fields: `slug` UK,
`name`, `description`, `sort_order`, `is_active`.

**`courses`**

| Column | Type | Description |
|---|---|---|
| id | uuid PK | |
| category_id | uuid FK → course_categories (set null) | |
| slug | text UK | URL identifier |
| title, summary, description | text | Content (length-limited) |
| target_language | text | BCP 47 tag of the language taught. Values are entered by the school, none are invented. |
| level | text | Free text until the school defines its level framework |
| cover_image_path | text | |
| status | text | `draft` · `published` · `archived`. `published` requires `published_at`. |
| is_free | boolean | Any registered student may enroll |
| purchase_price_minor, purchase_currency | bigint, char(3) | Optional one-off purchase price, both null or both set. Can't be combined with `is_free`. |
| purchase_access_days | int | Access length for a purchase (null means no end date) |
| sort_order, published_at, created_by | | |

**`course_instructors`**: PK `(course_id, instructor_id)`, `role` `lead` or `assistant`.

**`course_modules`**: ordered sections within a course (`title`, `summary`, `sort_order`). `UNIQUE (id, course_id)`
lets lessons enforce that their module belongs to the same course.

**`videos`**: Cloudflare Stream assets ([VIDEO_ARCHITECTURE.md](VIDEO_ARCHITECTURE.md)).

| Column | Type | Description |
|---|---|---|
| id | uuid PK | |
| provider | text | `cloudflare_stream` |
| provider_uid | text UK | Stream video UID. Required once past `pending_upload`. |
| title | text | Admin label |
| status | text | `pending_upload` · `processing` · `ready` · `error` · `deleted` |
| duration_seconds, size_bytes, original_filename | | Reported by Stream or the upload |
| require_signed_urls | boolean | Default **true**. False only for deliberately public videos such as a promo. |
| thumbnail_timestamp_pct | numeric 0–1 | Thumbnail frame position |
| error_reason, uploaded_by, ready_at | | |

**`lessons`**: the lesson **outline** (safe for a public syllabus).

| Column | Type | Description |
|---|---|---|
| id | uuid PK | |
| course_id | uuid FK → courses (cascade) | |
| module_id | uuid | Composite FK `(module_id, course_id)` → `course_modules`. `on delete set null (module_id)`. |
| slug | text | Unique per course |
| title, summary, sort_order, duration_seconds | | |
| is_preview | boolean | Free preview, open to visitors |
| status, published_at | | As for courses |
| video_id | uuid FK → videos (set null) | Main lesson video |

**`lesson_contents`**: the protected lesson body (PK = `lesson_id`, Markdown, up to 200,000 characters). It is a
separate table because RLS works per row: the outline is public, the body is entitled-only.

**`lesson_resources`**: downloadable files (private storage path) or `https://` links. A CHECK enforces exactly one
of the two, matching `kind`.

### 4.3 Memberships and payments

**`subscription_plans`**

| Column | Type | Description |
|---|---|---|
| id | uuid PK | |
| code | text UK | Stable identifier |
| name, description | text | Entered by the school |
| price_minor, currency | bigint > 0, char(3) default `ETB` | Current price. Payments snapshot it. |
| duration_days | int 1–3660 | Length of one paid period |
| grants_all_courses | boolean | True means every course; false means only `plan_courses` |
| is_active | boolean | Purchasable and renewable |
| is_public | boolean | Listed on the website (hidden plans can still be granted by admins) |
| sort_order | int | |

**`plan_courses`**: PK `(plan_id, course_id)`. Removing a row immediately removes access that came from that plan
(tested).

**`payments`**: one row per checkout attempt.

| Column | Type | Description |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → profiles (restrict) | Payer |
| purpose | text | `subscription` (requires `plan_id`) or `course_purchase` (requires `course_id`), enforced by CHECK |
| plan_id / course_id | uuid FK (restrict) | What is being bought |
| provider | text | `chapa` · `telebirr` · `manual` |
| method | text | Informational: the wallet or card reported by the provider |
| tx_ref | text UK | **Our** reference sent to the provider, `^[A-Za-z0-9._-]{8,64}$` |
| provider_reference | text | Provider's transaction id. Unique per provider, case-insensitive (partial unique index), so the same Telebirr receipt can't be credited twice. |
| amount_minor, currency | bigint, char(3) | **Server-side snapshot** of the price |
| status | text | `initiated` · `pending` · `under_review` · `succeeded` · `failed` · `cancelled` · `expired` · `refunded` · `partially_refunded` |
| checkout_url | text | `https://` only |
| failure_reason | text | |
| idempotency_key | text UK | Stops double-clicks from creating two checkouts |
| verified_at | ts | Set when the provider confirmed server-to-server. **Required** for `succeeded`/refunded statuses (CHECK). |
| fulfilled_at | ts | Set once access was granted. Requires `verified_at`. |
| expires_at | ts | Abandoned checkouts expire |
| metadata | jsonb | Sanitised provider details (never card data or secrets) |

**`payment_events`**: append-only (trigger rejects UPDATE and DELETE, even for the secret key). Columns: `payment_id`,
`event_type`, `source` (`server` · `return_page` · `callback` · `webhook` · `admin` · `reconciliation` · `system`),
`from_status`, `to_status`, `actor_id`, `details` jsonb.

**`refunds`**: `payment_id`, `amount_minor`, `reason` (required), `status` (`requested` · `processing` · `succeeded` ·
`failed` · `recorded_manual`), `provider_reference`, `processed_by`, `processed_at`. Phase 4 adds a check that
refunds never exceed the payment.

**`webhook_events`**: raw inbound webhooks for `chapa`, `telebirr` and `cloudflare_stream`. `UNIQUE (provider,
event_key)` provides replay protection and de-duplication. `signature_valid`, `payload`, `processed_at`, `outcome`,
`error`.

**`subscriptions`**

| Column | Type | Description |
|---|---|---|
| id | uuid PK | |
| user_id, plan_id | uuid FK (restrict) | |
| status | text | `active` · `expired` · `cancelled` · `suspended` |
| source | text | `payment` or `admin_grant` |
| current_period_start, current_period_end | ts | Paid window, `end > start` |
| cancelled_at, cancel_reason, granted_by | | |

Partial unique index: **one active subscription per student per plan**.

**`subscription_periods`**: every extension (`initial` · `renewal` · `admin_grant` · `admin_extension`) with its
window. **`payment_id` is UNIQUE**, so a payment can extend a membership at most once however many times it is
"verified" (tested). `initial`/`renewal` require a payment.

**`course_enrollments`**: `UNIQUE (user_id, course_id)`. `source` (`free` · `subscription` · `purchase` ·
`admin_grant`), `subscription_id` (required for `subscription`), `payment_id` (required for `purchase`), `status`
(`active` · `completed` · `suspended` · `revoked`), `access_expires_at`, `enrolled_at`, `completed_at` (required when
completed), `granted_by`.

### 4.4 Learning activity

**`video_watch_history`**: one aggregated row per `(user_id, lesson_id, video_id)`: `last_position_seconds`
(resume point), `furthest_position_seconds`, `watched_seconds` (accumulated from heartbeats), `view_count`,
`first_watched_at`, `last_watched_at`, `completed_at`.

**`learning_progress`**: PK `(user_id, lesson_id)`. `course_id` is denormalised for fast course progress and kept
correct by a composite FK `(lesson_id, course_id)` → `lessons (id, course_id)`. `status` (`in_progress` ·
`completed`, consistent with `completed_at` by CHECK), `progress_pct` 0–100.

Course-level progress is a query (or a `security_invoker` view in Phase 5): completed lessons divided by published
lessons.

### 4.5 Notifications, audit, settings

**`notifications`**: `user_id`, `type`, `title`, `body`, `link_path` (internal paths only, so it can't be used as an
open redirect, tested), `read_at`. Users may update only `read_at`.

**`admin_audit_logs`**: append-only. `actor_id` (no FK), `action` (for example `user_roles.insert`),
`entity_type`, `entity_id`, `summary`, `before_data`, `after_data`, `ip_address`, `user_agent`, `created_at`. Written
by trigger for roles, settings, plans, plan courses and account status changes, and by server services for other
admin actions.

**`platform_settings`**: `key` (dotted, for example `branding.logo_path`), `value` jsonb, `is_public`,
`description`, `updated_by`, `updated_at`. Seeded keys: the organization and product names (supplied by the
client), branding placeholders (null) and payment channel flags (all `false`).

## 5. Access functions (schema `private`, not exposed over HTTP)

| Function | Returns true when |
|---|---|
| `is_active_account()` | The current user's profile is `active` |
| `has_role(role)` | The current user holds the role **and** is active |
| `is_admin()` | `has_role('admin')` |
| `is_instructor_of(course)` | Active instructor role, an active `instructors` row linked to the user, assigned to the course |
| `is_student_of_current_instructor(user)` | That user is enrolled in a course the current instructor teaches |
| `has_course_access(course)` | Active account **and** an `active`/`completed` enrollment whose source is still valid (see [SYSTEM_ARCHITECTURE.md §6](SYSTEM_ARCHITECTURE.md)) and whose `access_expires_at` hasn't passed |
| `can_view_lesson_content(lesson)` | Admin, the course's instructor, or (lesson and course published) and (preview or `has_course_access`) |
| `can_manage_course(course)` | Admin or the course's instructor |

All are `SECURITY DEFINER` with `search_path = ''` and fully qualified names, and are executable only by the API
roles from inside SQL.

## 6. Indexing strategy

| Query | Index |
|---|---|
| Access checks (`has_course_access`) | `course_enrollments (user_id, course_id)` UK; `subscriptions` PK; `plan_courses (plan_id, course_id)` PK |
| Role checks on every request | `user_roles (user_id, role_code)` PK; `profiles` PK |
| Public catalog | `courses (sort_order) WHERE status = 'published'`; `lessons (course_id, sort_order)`; `course_modules (course_id, sort_order)` |
| Instructor scope | `course_instructors (instructor_id)`; `instructors.profile_id` UK |
| Student dashboard | `payments (user_id, created_at desc)`; `subscriptions (user_id, status)`; `video_watch_history (user_id, last_watched_at desc)`; `learning_progress (user_id, course_id)` |
| Expiry cron | `subscriptions (current_period_end) WHERE status = 'active'` |
| Payment operations | `payments (status, created_at)` partial on open statuses; `payments.tx_ref` UK; `(provider, upper(provider_reference))` partial UK |
| Webhook replay | `webhook_events (provider, event_key)` UK; partial index on unprocessed |
| Notifications | `(user_id, created_at desc)` and a partial index on unread |
| Audit log | `(created_at desc)`, `(actor_id, created_at desc)`, `(entity_type, entity_id)` |
| Admin search | `profiles (lower(email))` |

Every foreign key used in joins or cascades is indexed. Policies wrap `auth.uid()` and helper calls in
`(select ...)` so PostgreSQL evaluates them once per query, not once per row.

## 7. Data integrity rules

1. **Paid access requires verified payment**: `payments.status = 'succeeded'` requires `verified_at`, and fulfilment
   requires `verified_at`. Students and admins have no INSERT/UPDATE privilege on `payments`.
2. **Exactly-once fulfilment**: `subscription_periods.payment_id` UNIQUE. A provider transaction is credited once
   (partial UK on `provider_reference`), and `tx_ref` is unique.
3. **Consistency**: a module belongs to the lesson's course; `learning_progress.course_id` matches the lesson;
   purchase price and currency are set together; published content has `published_at`.
4. **Account lifecycle**: deleting an Auth user is blocked while financial records exist (`restrict`). Deletion
   requests are handled by an anonymisation procedure (Phase 3): clear personal fields, keep financial rows,
   ban the Auth user. This keeps the accounting trail and honours erasure where the law allows.
5. **History is immutable**: `payment_events` and `admin_audit_logs` reject UPDATE and DELETE by trigger.
6. **Administration can't lock itself out**: the last `admin` role can't be removed.
7. **Roles never come from user input**: the sign-up trigger ignores any `role` in sign-up metadata (tested).

## 8. Migration strategy

- **Tooling**: Supabase CLI migrations in `supabase/migrations/` (timestamped, applied in order).
  `supabase db push` for remote projects, `supabase migration up` locally.
- **Forward-only**: an applied migration is never edited. Corrections are new migrations.
- **Order of environments**: local, then staging project, then production. Production only after staging passes,
  with a fresh backup taken first (and PITR enabled on the production plan).
- **Non-destructive by default**: expand, migrate data, then contract. Add new columns or tables, backfill, switch
  code, and drop old objects only in a later release after verification. Destructive steps need explicit approval.
- **Tested before shipping**: `npm run test:db` builds a throw-away PostgreSQL, applies every migration and runs the
  authorization suite. CI runs it on every change (Phase 6).
- **Generated types**: after each migration, `npm run stack:types` regenerates `src/types/database.ts` from the local
  stack (same output as `supabase gen types typescript`). Done in Phase 2; see §10.
- **Supabase specifics**: keep the Data API's exposed schemas to `public` (and `graphql_public`). The `private`
  schema must stay unexposed. Grants are explicit, so the schema behaves the same on projects created before and
  after Supabase changed its default grants.
- **Status after Phase 2**: nothing has been applied to any hosted Supabase project. The four migrations have been
  applied only to the local stack (and rebuilt from an empty database to prove they apply in order). No destructive
  migration exists.

## 9. Database functions planned for later phases

| Function | Phase | Contract |
|---|---|---|
| `enroll_in_course(course_id)` | 2 **[Implemented]** | See §11.4. |
| `fulfill_payment(payment_id, provider_reference, verified jsonb)` | 4 | Called with the secret key after verification. Locks the payment, is a no-op if already fulfilled, creates or extends the subscription and period (or the purchase enrollment), sets `fulfilled_at` and writes `payment_events`, all in one transaction. |
| `record_lesson_progress(lesson_id, position, duration)` | 5 | Re-checks `can_view_lesson_content`, clamps values, upserts watch history and progress. |
| `expire_memberships()` | 4 | Cron: sets `status = 'expired'` where the period has ended and queues notifications. Access is already blocked by timestamps without it. |
| Anonymise account | 3 | Described in §7.4 |

## 10. Local development stack (Phase 2)

`npm run stack:up` (`scripts/local-stack.sh`, `supabase/local/docker-compose.yml`) runs the Supabase services the
app uses, from the official images, on the developer's machine only: PostgreSQL, Auth (GoTrue), the Data API
(PostgREST), Storage, an HTTP gateway on `localhost:54321` and a local email inbox (`localhost:54324`). It
generates its own JWT secret, keys and database password into `supabase/local/.env` (git-ignored), applies
`supabase/migrations/` in order and writes `.env.local` for the app. `npm run stack:demo` adds clearly-labelled
demo records (`supabase/local/demo-data.sql`, every record labelled "Demo"); they never belong in a hosted project.
`npm run stack:down` deletes the local containers and data.

## 11. Phase 2 additions (`20261207000100_phase2_public_site_and_students.sql`)

Additive only: new columns with safe defaults, new tables and functions, and one function body replaced
(`handle_new_user` keeps its behaviour and also records terms acceptance). Nothing is dropped or renamed.

### 11.1 New columns

| Table | Column | Notes |
|---|---|---|
| `courses` | `learning_objectives text[]`, `requirements text[]` | Up to 20 items of 1 to 300 characters each (`private.text_items_valid`); empty by default, so nothing shows until the school adds them |
| `courses` | `estimated_duration_minutes`, `is_featured` | Configured duration (null = not shown); homepage featured flag (partial index) |
| `subscription_plans` | `benefits text[]` | Benefit lines on the membership page, supplied by the school |
| `profiles` | `terms_version`, `terms_accepted_at` | Set at registration from sign-up metadata; both or neither; not in the student's column-level update grant |
| `profiles` | constraint `profiles_avatar_in_own_folder` | `avatar_path` must sit in the student's own folder (`<user id>/…`) |

### 11.2 New tables

| Table | Purpose | Access |
|---|---|---|
| `faq_items` | Public help answers | Anyone reads published items; admins manage; changes audited. Seeded with 7 answers about **how the platform works** (no prices, policies or claims about the school) for the school to review. |
| `contact_messages` | Contact form submissions | Written only by the server with the secret key after validation, honeypot and rate limit; admins read and triage (`new`, `read`, `archived`). Students and visitors cannot read any message, including their own. |
| `private.rate_limits` | Fixed-window counters | Not exposed over HTTP. Keys are `<action>:<sha-256>`; raw IPs or emails are rejected. |

### 11.3 Content settings

New `platform_settings` keys for the homepage and About page text, contact address, opening hours and social
links. **All start null**: the website hides the section, or shows a clearly-marked placeholder while
`site.show_content_placeholders` is true (turn it off before launch). No school information is invented.

### 11.4 Functions

| Function | Security | Contract |
|---|---|---|
| `search_published_courses(query, category_slug)` | INVOKER (caller's RLS applies) | Published courses only; every word must appear in the title, summary, level, category name or an instructor's name; uses `strpos`, so `%` and `_` are literal |
| `my_course_access(course_ids[])` | authenticated only | Whether the **caller** has access to each course; answers for nobody else |
| `enroll_in_course(course_id)` | DEFINER, authenticated only | The only way a student creates or renews an enrollment. Re-checks eligibility on the server: free published course → source `free`; active membership whose plan includes the course → source `subscription`. Errors: `sign_in_required`, `account_inactive`, `course_not_found`, `not_eligible`, `enrollment_blocked` (suspended or revoked enrollments are not re-opened by the student). Safe under double submission. |
| `consume_rate_limit(bucket, limit, window)` | DEFINER, secret key only | Counts one attempt; returns false over the limit; cleans up old windows |

### 11.5 Policies and storage

- Members can read the plans (and plan course lists) they hold even after a plan stops being listed, so the
  dashboard can still name it.
- Bucket `avatars` (**private**, 2 MB, JPEG/PNG/WebP): each student reads, uploads, replaces and deletes only
  `avatars/<own user id>/…`; administrators can read all. Shown through short-lived signed URLs. The server also
  checks the file's real type from its first bytes.
- Bucket `course-media` (public, 5 MB, JPEG/PNG/WebP): course covers and instructor photos; only administrators
  write.

All of the above is covered by `supabase/tests/rls_test.sql` (`npm run test:db`).

