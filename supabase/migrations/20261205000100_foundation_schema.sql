-- =============================================================================
-- Stars Language School — Digital Learning Platform
-- Migration 20261205000100: foundation schema (tables, constraints, indexes)
--
-- Developed by Eagle Labs for Stars Language School.
-- See docs/DATABASE_DESIGN.md for the design and the reasoning behind each table.
--
-- Rules for this file:
--   * Forward-only. Never edit this file after it has been applied to any shared
--     database; write a new migration instead.
--   * No destructive statements (no DROP of data-bearing objects).
--   * No business content: plans, prices, courses and instructors are entered by
--     Stars Language School through the admin dashboard (Phase 3), never invented here.
--   * Row Level Security, grants and helper functions live in the next migrations.
--     Until those run, Supabase's Data API must not be pointed at this schema.
-- =============================================================================

-- Private schema: helper functions used by security policies. It is NOT added to
-- the Supabase Data API's exposed schemas, so nothing in it is callable over HTTP.
create schema if not exists private;
revoke all on schema private from public;

-- -----------------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- -----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- =============================================================================
-- 1. IDENTITY & ACCESS
-- =============================================================================

-- Assignable roles. "Visitor" (no account) and "Active Subscriber" (a paid,
-- unexpired membership) are deliberately NOT stored roles: a visitor has no row,
-- and subscriber status is computed from public.subscriptions at the moment of
-- each access check, so it can never go stale.
create table public.roles (
  code         text primary key check (code ~ '^[a-z][a-z_]{1,30}$'),
  name         text not null check (length(btrim(name)) between 1 and 60),
  description  text check (description is null or length(description) <= 500),
  is_staff     boolean not null default false,
  created_at   timestamptz not null default now()
);

insert into public.roles (code, name, description, is_staff) values
  ('student',    'Registered Student', 'Default role of every registered account. Grants no paid content by itself.', false),
  ('instructor', 'Instructor',         'Teaches the courses they are assigned to. Grants no administrative permissions.', true),
  ('admin',      'Administrator',      'Manages the platform. Granted only by an existing administrator or the documented bootstrap procedure.', true)
on conflict (code) do nothing;

-- One profile per Supabase Auth user (created by trigger in the next migration).
create table public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  email              text,  -- read-only copy of auth.users.email for admin search; maintained by trigger
  full_name          text check (full_name is null or length(btrim(full_name)) between 1 and 120),
  display_name       text check (display_name is null or length(btrim(display_name)) between 1 and 60),
  phone              text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  preferred_locale   text not null default 'en' check (preferred_locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
  avatar_path        text check (avatar_path is null or length(avatar_path) <= 300),
  account_status     text not null default 'active'
                       check (account_status in ('active', 'suspended', 'deactivated')),
  status_reason      text check (status_reason is null or length(status_reason) <= 500),
  status_changed_at  timestamptz,
  status_changed_by  uuid references public.profiles (id) on delete set null,
  last_seen_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index profiles_email_idx  on public.profiles (lower(email));
create index profiles_status_idx on public.profiles (account_status) where account_status <> 'active';
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

create table public.user_roles (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  role_code   text not null references public.roles (code) on delete restrict,
  granted_by  uuid references public.profiles (id) on delete set null,
  granted_at  timestamptz not null default now(),
  primary key (user_id, role_code)
);
create index user_roles_role_idx on public.user_roles (role_code);

-- =============================================================================
-- 2. CATALOG: instructors, categories, courses, modules, videos, lessons
-- =============================================================================

-- Public instructor profile. profile_id links it to a login when the instructor
-- has one; an instructor can be listed before they have an account.
create table public.instructors (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid unique references public.profiles (id) on delete set null,
  display_name  text not null check (length(btrim(display_name)) between 1 and 120),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  bio           text check (bio is null or length(bio) <= 5000),
  photo_path    text check (photo_path is null or length(photo_path) <= 300),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger instructors_set_updated_at before update on public.instructors
  for each row execute function private.set_updated_at();

create table public.course_categories (
  id           uuid primary key default gen_random_uuid(),
  parent_id    uuid references public.course_categories (id) on delete restrict,
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  name         text not null check (length(btrim(name)) between 1 and 120),
  description  text check (description is null or length(description) <= 2000),
  sort_order   integer not null default 0,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (parent_id is null or parent_id <> id)
);
create index course_categories_parent_idx on public.course_categories (parent_id);
create trigger course_categories_set_updated_at before update on public.course_categories
  for each row execute function private.set_updated_at();

create table public.courses (
  id                    uuid primary key default gen_random_uuid(),
  category_id           uuid references public.course_categories (id) on delete set null,
  slug                  text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 100),
  title                 text not null check (length(btrim(title)) between 1 and 200),
  summary               text check (summary is null or length(summary) <= 500),
  description           text check (description is null or length(description) <= 20000),
  target_language       text check (target_language is null or target_language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'), -- BCP 47 tag of the language taught
  level                 text check (level is null or length(btrim(level)) between 1 and 60),  -- free text until the school defines its levels
  cover_image_path      text check (cover_image_path is null or length(cover_image_path) <= 300),
  status                text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  is_free               boolean not null default false,  -- any registered student may enroll
  purchase_price_minor  bigint check (purchase_price_minor is null or purchase_price_minor > 0), -- null = not sold individually
  purchase_currency     char(3) check (purchase_currency is null or purchase_currency ~ '^[A-Z]{3}$'),
  purchase_access_days  integer check (purchase_access_days is null or purchase_access_days between 1 and 3660), -- null = no end date
  sort_order            integer not null default 0,
  published_at          timestamptz,
  created_by            uuid references public.profiles (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  check ((purchase_price_minor is null) = (purchase_currency is null)),
  check (not (is_free and purchase_price_minor is not null)),
  check (status <> 'published' or published_at is not null)
);
create index courses_category_idx  on public.courses (category_id);
create index courses_published_idx on public.courses (sort_order) where status = 'published';
create trigger courses_set_updated_at before update on public.courses
  for each row execute function private.set_updated_at();

create table public.course_instructors (
  course_id      uuid not null references public.courses (id) on delete cascade,
  instructor_id  uuid not null references public.instructors (id) on delete cascade,
  role           text not null default 'lead' check (role in ('lead', 'assistant')),
  created_at     timestamptz not null default now(),
  primary key (course_id, instructor_id)
);
create index course_instructors_instructor_idx on public.course_instructors (instructor_id);

create table public.course_modules (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references public.courses (id) on delete cascade,
  title       text not null check (length(btrim(title)) between 1 and 200),
  summary     text check (summary is null or length(summary) <= 1000),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, course_id)  -- target of lessons' composite foreign key
);
create index course_modules_course_idx on public.course_modules (course_id, sort_order);
create trigger course_modules_set_updated_at before update on public.course_modules
  for each row execute function private.set_updated_at();

-- A video hosted on Cloudflare Stream. The platform stores only the Stream video
-- UID and metadata; the media itself never touches our servers or database.
create table public.videos (
  id                       uuid primary key default gen_random_uuid(),
  provider                 text not null default 'cloudflare_stream' check (provider in ('cloudflare_stream')),
  provider_uid             text unique check (provider_uid is null or provider_uid ~ '^[A-Za-z0-9]{8,64}$'),
  title                    text not null check (length(btrim(title)) between 1 and 200),
  status                   text not null default 'pending_upload'
                             check (status in ('pending_upload', 'processing', 'ready', 'error', 'deleted')),
  duration_seconds         numeric(10, 2) check (duration_seconds is null or duration_seconds >= 0),
  require_signed_urls      boolean not null default true,  -- protected playback; false only for deliberately public videos
  thumbnail_timestamp_pct  numeric(5, 4) check (thumbnail_timestamp_pct is null or thumbnail_timestamp_pct between 0 and 1),
  original_filename        text check (original_filename is null or length(original_filename) <= 255),
  size_bytes               bigint check (size_bytes is null or size_bytes >= 0),
  error_reason             text check (error_reason is null or length(error_reason) <= 1000),
  uploaded_by              uuid references public.profiles (id) on delete set null,
  ready_at                 timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  check (status in ('pending_upload', 'error') or provider_uid is not null)
);
create index videos_status_idx on public.videos (status);
create trigger videos_set_updated_at before update on public.videos
  for each row execute function private.set_updated_at();

-- Lesson outline (title, order, preview flag). Safe to show in a course's public
-- syllabus. The paid part of a lesson lives in lesson_contents / lesson_resources /
-- the video, each protected separately.
create table public.lessons (
  id                uuid primary key default gen_random_uuid(),
  course_id         uuid not null references public.courses (id) on delete cascade,
  module_id         uuid,
  slug              text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 100),
  title             text not null check (length(btrim(title)) between 1 and 200),
  summary           text check (summary is null or length(summary) <= 1000),
  sort_order        integer not null default 0,
  is_preview        boolean not null default false,  -- free preview, open to visitors
  status            text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  video_id          uuid references public.videos (id) on delete set null,
  duration_seconds  integer check (duration_seconds is null or duration_seconds >= 0),
  published_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (course_id, slug),
  unique (id, course_id),  -- target of learning_progress' composite foreign key
  -- a lesson's module must belong to the same course
  foreign key (module_id, course_id) references public.course_modules (id, course_id) on delete set null (module_id),
  check (status <> 'published' or published_at is not null)
);
create index lessons_course_idx on public.lessons (course_id, sort_order);
create index lessons_module_idx on public.lessons (module_id);
create index lessons_video_idx  on public.lessons (video_id);
create trigger lessons_set_updated_at before update on public.lessons
  for each row execute function private.set_updated_at();

create table public.lesson_contents (
  lesson_id    uuid primary key references public.lessons (id) on delete cascade,
  body_format  text not null default 'markdown' check (body_format in ('markdown')),
  body         text check (body is null or length(body) <= 200000),
  updated_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger lesson_contents_set_updated_at before update on public.lesson_contents
  for each row execute function private.set_updated_at();

create table public.lesson_resources (
  id            uuid primary key default gen_random_uuid(),
  lesson_id     uuid not null references public.lessons (id) on delete cascade,
  title         text not null check (length(btrim(title)) between 1 and 200),
  kind          text not null check (kind in ('file', 'link')),
  storage_path  text check (storage_path is null or length(storage_path) <= 500),  -- object in a PRIVATE storage bucket
  url           text check (url is null or (url ~ '^https://' and length(url) <= 2000)),
  mime_type     text check (mime_type is null or length(mime_type) <= 100),
  size_bytes    bigint check (size_bytes is null or size_bytes >= 0),
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check ((kind = 'file' and storage_path is not null and url is null)
      or (kind = 'link' and url is not null and storage_path is null))
);
create index lesson_resources_lesson_idx on public.lesson_resources (lesson_id, sort_order);
create trigger lesson_resources_set_updated_at before update on public.lesson_resources
  for each row execute function private.set_updated_at();

-- =============================================================================
-- 3. MEMBERSHIPS & PAYMENTS
-- Money is stored as integer minor units (santim for ETB) to avoid rounding errors.
-- =============================================================================

create table public.subscription_plans (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(code) <= 60),
  name                text not null check (length(btrim(name)) between 1 and 120),
  description         text check (description is null or length(description) <= 4000),
  price_minor         bigint not null check (price_minor > 0),
  currency            char(3) not null default 'ETB' check (currency ~ '^[A-Z]{3}$'),
  duration_days       integer not null check (duration_days between 1 and 3660),
  grants_all_courses  boolean not null default false,  -- true: every course; false: only plan_courses
  is_active           boolean not null default true,   -- can be purchased / renewed
  is_public           boolean not null default true,   -- listed on the website
  sort_order          integer not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create trigger subscription_plans_set_updated_at before update on public.subscription_plans
  for each row execute function private.set_updated_at();

create table public.plan_courses (
  plan_id     uuid not null references public.subscription_plans (id) on delete cascade,
  course_id   uuid not null references public.courses (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (plan_id, course_id)
);
create index plan_courses_course_idx on public.plan_courses (course_id);

-- One row per checkout attempt. The amount is a server-side snapshot of the plan or
-- course price at the time of checkout; it is never taken from the browser.
create table public.payments (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles (id) on delete restrict,
  purpose             text not null check (purpose in ('subscription', 'course_purchase')),
  plan_id             uuid references public.subscription_plans (id) on delete restrict,
  course_id           uuid references public.courses (id) on delete restrict,
  provider            text not null check (provider in ('chapa', 'telebirr', 'manual')),
  method              text check (method is null or length(method) <= 40),  -- informational: the wallet/card the provider reports
  tx_ref              text not null unique check (tx_ref ~ '^[A-Za-z0-9._-]{8,64}$'),  -- our reference, sent to the provider
  provider_reference  text check (provider_reference is null or length(provider_reference) between 3 and 120),
  amount_minor        bigint not null check (amount_minor > 0),
  currency            char(3) not null check (currency ~ '^[A-Z]{3}$'),
  status              text not null default 'initiated'
                        check (status in ('initiated', 'pending', 'under_review', 'succeeded', 'failed',
                                          'cancelled', 'expired', 'refunded', 'partially_refunded')),
  checkout_url        text check (checkout_url is null or checkout_url ~ '^https://'),
  failure_reason      text check (failure_reason is null or length(failure_reason) <= 1000),
  idempotency_key     text unique check (idempotency_key is null or length(idempotency_key) between 8 and 100),
  verified_at         timestamptz,  -- when the provider confirmed the payment server-to-server
  fulfilled_at        timestamptz,  -- when access was granted for it (exactly once)
  expires_at          timestamptz,  -- an unpaid checkout is abandoned after this
  metadata            jsonb not null default '{}'::jsonb,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check ((purpose = 'subscription'    and plan_id is not null and course_id is null)
      or (purpose = 'course_purchase' and course_id is not null and plan_id is null)),
  check (status not in ('succeeded', 'refunded', 'partially_refunded') or verified_at is not null),
  check (fulfilled_at is null or verified_at is not null)
);
create index payments_user_idx on public.payments (user_id, created_at desc);
create index payments_open_idx on public.payments (status, created_at) where status in ('initiated', 'pending', 'under_review');
-- the same provider transaction can never be credited twice (also blocks re-using a Telebirr receipt)
create unique index payments_provider_reference_key on public.payments (provider, upper(provider_reference))
  where provider_reference is not null;
create trigger payments_set_updated_at before update on public.payments
  for each row execute function private.set_updated_at();

-- Append-only history of everything that happened to a payment.
create table public.payment_events (
  id           bigint generated always as identity primary key,
  payment_id   uuid not null references public.payments (id) on delete restrict,
  event_type   text not null check (event_type ~ '^[a-z][a-z_.]{2,60}$'),
  source       text not null check (source in ('server', 'return_page', 'callback', 'webhook', 'admin', 'reconciliation', 'system')),
  from_status  text,
  to_status    text,
  actor_id     uuid,  -- no foreign key: history must outlive accounts
  details      jsonb not null default '{}'::jsonb,  -- sanitised: never card data or secrets
  created_at   timestamptz not null default now()
);
create index payment_events_payment_idx on public.payment_events (payment_id, id);

create table public.refunds (
  id                  uuid primary key default gen_random_uuid(),
  payment_id          uuid not null references public.payments (id) on delete restrict,
  amount_minor        bigint not null check (amount_minor > 0),
  reason              text not null check (length(btrim(reason)) between 3 and 1000),
  status              text not null default 'requested'
                        check (status in ('requested', 'processing', 'succeeded', 'failed', 'recorded_manual')),
  provider_reference  text check (provider_reference is null or length(provider_reference) <= 120),
  processed_by        uuid references public.profiles (id) on delete set null,
  processed_at        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index refunds_payment_idx on public.refunds (payment_id);
create trigger refunds_set_updated_at before update on public.refunds
  for each row execute function private.set_updated_at();

-- Raw inbound webhooks (payments and video), de-duplicated by (provider, event_key).
create table public.webhook_events (
  id               bigint generated always as identity primary key,
  provider         text not null check (provider in ('chapa', 'telebirr', 'cloudflare_stream')),
  event_key        text not null check (length(event_key) between 1 and 200),
  signature_valid  boolean not null,
  payload          jsonb,
  received_at      timestamptz not null default now(),
  processed_at     timestamptz,
  outcome          text check (outcome is null or length(outcome) <= 60),
  error            text check (error is null or length(error) <= 1000),
  unique (provider, event_key)
);
create index webhook_events_unprocessed_idx on public.webhook_events (provider, received_at) where processed_at is null;

-- A student's membership in a plan. "Active subscriber" = a row with
-- status 'active' AND current_period_start <= now() < current_period_end.
create table public.subscriptions (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references public.profiles (id) on delete restrict,
  plan_id               uuid not null references public.subscription_plans (id) on delete restrict,
  status                text not null default 'active' check (status in ('active', 'expired', 'cancelled', 'suspended')),
  source                text not null check (source in ('payment', 'admin_grant')),
  current_period_start  timestamptz not null,
  current_period_end    timestamptz not null,
  cancelled_at          timestamptz,
  cancel_reason         text check (cancel_reason is null or length(cancel_reason) <= 500),
  granted_by            uuid references public.profiles (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  check (current_period_end > current_period_start)
);
create unique index subscriptions_one_active_per_plan on public.subscriptions (user_id, plan_id) where status = 'active';
create index subscriptions_user_idx   on public.subscriptions (user_id, status);
create index subscriptions_expiry_idx on public.subscriptions (current_period_end) where status = 'active';
create trigger subscriptions_set_updated_at before update on public.subscriptions
  for each row execute function private.set_updated_at();

-- Every period a subscription was extended by. payment_id is unique, so a payment
-- can extend a membership at most once, however many times it is "verified".
create table public.subscription_periods (
  id               uuid primary key default gen_random_uuid(),
  subscription_id  uuid not null references public.subscriptions (id) on delete restrict,
  payment_id       uuid unique references public.payments (id) on delete restrict,
  kind             text not null check (kind in ('initial', 'renewal', 'admin_grant', 'admin_extension')),
  period_start     timestamptz not null,
  period_end       timestamptz not null,
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  check (period_end > period_start),
  check (kind not in ('initial', 'renewal') or payment_id is not null)
);
create index subscription_periods_subscription_idx on public.subscription_periods (subscription_id, period_start);

-- Explicit link between a student and a course. A subscription ENTITLES a student
-- to enroll in the plan's courses; it does not enroll them in every course.
create table public.course_enrollments (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete restrict,
  course_id          uuid not null references public.courses (id) on delete restrict,
  source             text not null check (source in ('free', 'subscription', 'purchase', 'admin_grant')),
  subscription_id    uuid references public.subscriptions (id) on delete restrict,
  payment_id         uuid references public.payments (id) on delete restrict,
  status             text not null default 'active' check (status in ('active', 'completed', 'suspended', 'revoked')),
  access_expires_at  timestamptz,  -- optional hard end (purchases with limited access, time-boxed grants)
  enrolled_at        timestamptz not null default now(),
  completed_at       timestamptz,
  granted_by         uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (user_id, course_id),
  check (source <> 'subscription' or subscription_id is not null),
  check (source <> 'purchase' or payment_id is not null),
  check (status <> 'completed' or completed_at is not null)
);
create index course_enrollments_course_idx       on public.course_enrollments (course_id, status);
create index course_enrollments_subscription_idx on public.course_enrollments (subscription_id) where subscription_id is not null;
create index course_enrollments_payment_idx      on public.course_enrollments (payment_id) where payment_id is not null;
create trigger course_enrollments_set_updated_at before update on public.course_enrollments
  for each row execute function private.set_updated_at();

-- =============================================================================
-- 4. LEARNING ACTIVITY
-- =============================================================================

-- Aggregated viewing per student, lesson and video (one row, updated by heartbeats).
create table public.video_watch_history (
  id                         uuid primary key default gen_random_uuid(),
  user_id                    uuid not null references public.profiles (id) on delete cascade,
  lesson_id                  uuid not null references public.lessons (id) on delete cascade,
  video_id                   uuid not null references public.videos (id) on delete cascade,
  last_position_seconds      numeric(10, 2) not null default 0 check (last_position_seconds >= 0),
  furthest_position_seconds  numeric(10, 2) not null default 0 check (furthest_position_seconds >= 0),
  watched_seconds            numeric(12, 2) not null default 0 check (watched_seconds >= 0),
  view_count                 integer not null default 1 check (view_count >= 0),
  first_watched_at           timestamptz not null default now(),
  last_watched_at            timestamptz not null default now(),
  completed_at               timestamptz,
  unique (user_id, lesson_id, video_id)
);
create index video_watch_history_video_idx       on public.video_watch_history (video_id);
create index video_watch_history_user_recent_idx on public.video_watch_history (user_id, last_watched_at desc);

create table public.learning_progress (
  user_id       uuid not null references public.profiles (id) on delete cascade,
  lesson_id     uuid not null,
  course_id     uuid not null,
  status        text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  progress_pct  numeric(5, 2) not null default 0 check (progress_pct between 0 and 100),
  started_at    timestamptz not null default now(),
  completed_at  timestamptz,
  updated_at    timestamptz not null default now(),
  primary key (user_id, lesson_id),
  -- course_id is denormalised for fast course progress; it must match the lesson's course
  foreign key (lesson_id, course_id) references public.lessons (id, course_id) on delete cascade,
  check ((status = 'completed') = (completed_at is not null))
);
create index learning_progress_course_idx on public.learning_progress (user_id, course_id);
create trigger learning_progress_set_updated_at before update on public.learning_progress
  for each row execute function private.set_updated_at();

-- =============================================================================
-- 5. NOTIFICATIONS, AUDIT, SETTINGS
-- =============================================================================

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  type        text not null check (type ~ '^[a-z][a-z_.]{2,60}$'),
  title       text not null check (length(btrim(title)) between 1 and 200),
  body        text check (body is null or length(body) <= 2000),
  link_path   text check (link_path is null or (link_path ~ '^/($|[^/\\])' and length(link_path) <= 500)),  -- internal paths only
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx   on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- Append-only record of administrative actions (enforced by trigger in the next migration).
create table public.admin_audit_logs (
  id           bigint generated always as identity primary key,
  actor_id     uuid,  -- no foreign key: the log must outlive accounts
  action       text not null check (action ~ '^[a-z][a-z0-9_.]{2,80}$'),
  entity_type  text not null check (length(entity_type) between 1 and 60),
  entity_id    text check (entity_id is null or length(entity_id) <= 100),
  summary      text check (summary is null or length(summary) <= 1000),
  before_data  jsonb,
  after_data   jsonb,
  ip_address   inet,
  user_agent   text check (user_agent is null or length(user_agent) <= 500),
  created_at   timestamptz not null default now()
);
create index admin_audit_logs_created_idx on public.admin_audit_logs (created_at desc);
create index admin_audit_logs_actor_idx   on public.admin_audit_logs (actor_id, created_at desc);
create index admin_audit_logs_entity_idx  on public.admin_audit_logs (entity_type, entity_id);

create table public.platform_settings (
  key          text primary key check (key ~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$' and length(key) <= 80),
  value        jsonb not null,
  is_public    boolean not null default false,  -- true: readable by visitors (branding, feature flags shown in the UI)
  description  text check (description is null or length(description) <= 500),
  updated_by   uuid references public.profiles (id) on delete set null,
  updated_at   timestamptz not null default now()
);
create trigger platform_settings_set_updated_at before update on public.platform_settings
  for each row execute function private.set_updated_at();

-- Settings keys with SAFE defaults only. Branding values that Stars Language School
-- has not supplied yet are null (the UI falls back to neutral defaults). Every
-- payment channel starts disabled until it is configured and tested (Phase 4).
insert into public.platform_settings (key, value, is_public, description) values
  ('branding.organization_name', to_jsonb('Stars Language School'::text), true, 'Organization name shown across the platform.'),
  ('branding.product_name', to_jsonb('Stars Language School''s Digital Learning Platform'::text), true, 'Product name used in titles and emails.'),
  ('branding.logo_path', 'null'::jsonb, true, 'Logo asset path. Null until Stars Language School supplies its logo.'),
  ('branding.colors', 'null'::jsonb, true, 'Brand colour tokens (see docs/DESIGN_SYSTEM.md). Null = neutral defaults.'),
  ('branding.contact_email', 'null'::jsonb, true, 'Public contact email. Null until supplied by the school.'),
  ('branding.contact_phone', 'null'::jsonb, true, 'Public contact phone. Null until supplied by the school.'),
  ('payments.chapa_enabled', 'false'::jsonb, false, 'Online payments through Chapa (Phase 4).'),
  ('payments.telebirr_direct_enabled', 'false'::jsonb, false, 'Direct Telebirr merchant integration (needs Ethio Telecom merchant onboarding).'),
  ('payments.manual_review_enabled', 'false'::jsonb, false, 'Manual payment submission with administrator review (fallback channel).')
on conflict (key) do nothing;
