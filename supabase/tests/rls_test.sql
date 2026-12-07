-- =============================================================================
-- Stars Language School — authorization tests for the database layer
--
-- Proves the authorization matrix in docs/SECURITY_ARCHITECTURE.md against the
-- real migrations. Run by scripts/test-db.sh on a THROW-AWAY local PostgreSQL
-- (never against Supabase). Every check prints "ok - ..."; the first failure stops
-- the run with a non-zero exit code.
--
-- All fixture data below is synthetic test data (example.test addresses, generic
-- names). It is not Stars Language School content and is never seeded anywhere.
-- =============================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;

-- -----------------------------------------------------------------------------
-- Test helpers (schema "tests", created only in the throw-away database)
-- -----------------------------------------------------------------------------
create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

create function tests.ok(p_condition boolean, p_message text) returns void
language plpgsql as $$
begin
  if p_condition is distinct from true then
    raise exception 'FAILED - %', p_message;
  end if;
  raise notice 'ok - %', p_message;
end;
$$;

-- Runs p_sql and passes only if it raises an error (permission denied, RLS
-- violation, constraint, trigger...). Runs with the caller's role and claims.
create function tests.fails(p_sql text, p_message text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    raise notice 'ok - % (refused: %)', p_message, sqlerrm;
    return;
  end;
  raise exception 'FAILED - % (statement was allowed: %)', p_message, p_sql;
end;
$$;

-- Number of rows p_sql returns, as seen by the caller.
create function tests.rows(p_sql text) returns bigint
language plpgsql as $$
declare n bigint;
begin
  execute format('with q as (%s) select count(*) from q', p_sql) into n;
  return n;
end;
$$;

-- A write the caller must not be able to make: passes if it raises an error OR
-- affects zero rows (an UPDATE/DELETE filtered out by RLS changes nothing silently).
create function tests.denied(p_sql text, p_message text) returns void
language plpgsql as $$
declare n bigint;
begin
  begin
    execute format('with q as (%s returning 1) select count(*) from q', p_sql) into n;
  exception when others then
    raise notice 'ok - % (refused: %)', p_message, sqlerrm;
    return;
  end;
  if n = 0 then
    raise notice 'ok - % (no rows affected)', p_message;
    return;
  end if;
  raise exception 'FAILED - % (% rows were changed: %)', p_message, n, p_sql;
end;
$$;

grant execute on all functions in schema tests to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Fixtures (as the database owner)
--   a1 admin            i1 instructor of C1 and draft C3
--   s1 registered only  s2 subscriber, enrolled in C1 via plan P
--   s3 subscriber, NOT enrolled in anything
--   s4 subscriber whose membership period has ended
--   s5 suspended subscriber (enrolled in C1)
--   s6 enrolled in the free course C4
-- -----------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@example.test',      '{"full_name":"Test Admin"}'),
  ('00000000-0000-4000-8000-0000000000b1', 'instructor@example.test', '{"full_name":"Test Instructor"}'),
  ('00000000-0000-4000-8000-0000000000c1', 'student1@example.test',   '{"full_name":"Test Student One","role":"admin"}'),
  ('00000000-0000-4000-8000-0000000000c2', 'student2@example.test',   '{}'),
  ('00000000-0000-4000-8000-0000000000c3', 'student3@example.test',   '{}'),
  ('00000000-0000-4000-8000-0000000000c4', 'student4@example.test',   '{}'),
  ('00000000-0000-4000-8000-0000000000c5', 'student5@example.test',   '{}'),
  ('00000000-0000-4000-8000-0000000000c6', 'student6@example.test',   '{}');

select tests.ok((select count(*) from public.profiles) = 8, 'sign-up trigger creates one profile per auth user');
select tests.ok((select count(*) from public.user_roles where role_code = 'student') = 8, 'every new account gets exactly the student role');
select tests.ok(not exists (select 1 from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000c1' and role_code = 'admin'),
                'a "role" smuggled into sign-up metadata is ignored');
select tests.ok((select full_name from public.profiles where id = '00000000-0000-4000-8000-0000000000c1') = 'Test Student One',
                'full_name is copied from sign-up metadata');

-- staff roles (bootstrap: done by the database owner, as the documented procedure does)
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin'),
  ('00000000-0000-4000-8000-0000000000b1', 'instructor');
update public.profiles set account_status = 'suspended', status_reason = 'test' where id = '00000000-0000-4000-8000-0000000000c5';

insert into public.instructors (id, profile_id, display_name, slug) values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b1', 'Test Instructor', 'test-instructor');

insert into public.course_categories (id, slug, name) values ('20000000-0000-4000-8000-000000000001', 'test-category', 'Test Category');

insert into public.courses (id, category_id, slug, title, status, published_at, is_free) values
  ('30000000-0000-4000-8000-0000000000c1', '20000000-0000-4000-8000-000000000001', 'course-one',   'Course One',   'published', now(), false),
  ('30000000-0000-4000-8000-0000000000c2', '20000000-0000-4000-8000-000000000001', 'course-two',   'Course Two',   'published', now(), false),
  ('30000000-0000-4000-8000-0000000000c3', '20000000-0000-4000-8000-000000000001', 'course-three', 'Course Three', 'draft',     null,  false),
  ('30000000-0000-4000-8000-0000000000c4', '20000000-0000-4000-8000-000000000001', 'course-four',  'Course Four',  'published', now(), true);

insert into public.course_instructors (course_id, instructor_id) values
  ('30000000-0000-4000-8000-0000000000c1', '10000000-0000-4000-8000-000000000001'),
  ('30000000-0000-4000-8000-0000000000c3', '10000000-0000-4000-8000-000000000001');

insert into public.lessons (id, course_id, slug, title, status, published_at, is_preview) values
  ('40000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-0000000000c1', 'preview', 'Preview Lesson', 'published', now(), true),
  ('40000000-0000-4000-8000-000000000011', '30000000-0000-4000-8000-0000000000c1', 'paid',    'Paid Lesson',    'published', now(), false),
  ('40000000-0000-4000-8000-000000000012', '30000000-0000-4000-8000-0000000000c1', 'draft',   'Draft Lesson',   'draft',     null,  false),
  ('40000000-0000-4000-8000-000000000021', '30000000-0000-4000-8000-0000000000c2', 'paid',    'C2 Paid Lesson', 'published', now(), false),
  ('40000000-0000-4000-8000-000000000031', '30000000-0000-4000-8000-0000000000c3', 'draft',   'C3 Lesson',      'draft',     null,  false),
  ('40000000-0000-4000-8000-000000000041', '30000000-0000-4000-8000-0000000000c4', 'free',    'C4 Free Lesson', 'published', now(), false);

insert into public.lesson_contents (lesson_id, body)
select id, 'Body of ' || title from public.lessons;

insert into public.subscription_plans (id, code, name, price_minor, duration_days, is_public, is_active) values
  ('50000000-0000-4000-8000-000000000001', 'test-plan', 'Test Plan', 100000, 30, true, true),
  ('50000000-0000-4000-8000-000000000002', 'hidden-plan', 'Hidden Plan', 100000, 30, false, true);
insert into public.plan_courses (plan_id, course_id) values ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-0000000000c1');

insert into public.subscriptions (id, user_id, plan_id, status, source, current_period_start, current_period_end) values
  ('60000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000c2', '50000000-0000-4000-8000-000000000001', 'active', 'admin_grant', now() - interval '1 day', now() + interval '29 days'),
  ('60000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000c3', '50000000-0000-4000-8000-000000000001', 'active', 'admin_grant', now() - interval '1 day', now() + interval '29 days'),
  ('60000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-0000000000c4', '50000000-0000-4000-8000-000000000001', 'active', 'admin_grant', now() - interval '31 days', now() - interval '1 day'),
  ('60000000-0000-4000-8000-0000000000c5', '00000000-0000-4000-8000-0000000000c5', '50000000-0000-4000-8000-000000000001', 'active', 'admin_grant', now() - interval '1 day', now() + interval '29 days');

insert into public.course_enrollments (user_id, course_id, source, subscription_id) values
  ('00000000-0000-4000-8000-0000000000c2', '30000000-0000-4000-8000-0000000000c1', 'subscription', '60000000-0000-4000-8000-0000000000c2'),
  ('00000000-0000-4000-8000-0000000000c4', '30000000-0000-4000-8000-0000000000c1', 'subscription', '60000000-0000-4000-8000-0000000000c4'),
  ('00000000-0000-4000-8000-0000000000c5', '30000000-0000-4000-8000-0000000000c1', 'subscription', '60000000-0000-4000-8000-0000000000c5');
insert into public.course_enrollments (user_id, course_id, source) values
  ('00000000-0000-4000-8000-0000000000c6', '30000000-0000-4000-8000-0000000000c4', 'free');

insert into public.payments (id, user_id, purpose, plan_id, provider, tx_ref, amount_minor, currency, status) values
  ('70000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000c2', 'subscription', '50000000-0000-4000-8000-000000000001', 'chapa', 'TEST-TXREF-0001', 100000, 'ETB', 'initiated');
insert into public.payment_events (payment_id, event_type, source, to_status)
  values ('70000000-0000-4000-8000-0000000000c2', 'payment.initiated', 'server', 'initiated');
insert into public.notifications (id, user_id, type, title) values
  ('80000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000c2', 'membership.test', 'Test notification');

-- -----------------------------------------------------------------------------
-- Integrity constraints (as owner)
-- -----------------------------------------------------------------------------
insert into public.course_modules (id, course_id, title) values ('90000000-0000-4000-8000-0000000000c2', '30000000-0000-4000-8000-0000000000c2', 'C2 Module');
select tests.fails($$update public.lessons set module_id = '90000000-0000-4000-8000-0000000000c2' where id = '40000000-0000-4000-8000-000000000011'$$,
                   'a lesson cannot be placed in a module of another course');
select tests.fails($$insert into public.course_enrollments (user_id, course_id, source) values ('00000000-0000-4000-8000-0000000000c3', '30000000-0000-4000-8000-0000000000c2', 'subscription')$$,
                   'a subscription enrollment must reference a subscription');
select tests.fails($$insert into public.course_enrollments (user_id, course_id, source, subscription_id) values ('00000000-0000-4000-8000-0000000000c2', '30000000-0000-4000-8000-0000000000c1', 'subscription', '60000000-0000-4000-8000-0000000000c2')$$,
                   'a student has at most one enrollment per course');
select tests.fails($$insert into public.subscriptions (user_id, plan_id, source, current_period_start, current_period_end) values ('00000000-0000-4000-8000-0000000000c2', '50000000-0000-4000-8000-000000000001', 'admin_grant', now(), now() + interval '1 day')$$,
                   'at most one active subscription per student and plan');
select tests.fails($$insert into public.payments (user_id, purpose, provider, tx_ref, amount_minor, currency) values ('00000000-0000-4000-8000-0000000000c2', 'subscription', 'chapa', 'TEST-TXREF-0002', 100000, 'ETB')$$,
                   'a subscription payment must name its plan');
select tests.fails($$update public.payments set status = 'succeeded' where id = '70000000-0000-4000-8000-0000000000c2'$$,
                   'a payment cannot be marked succeeded without server-side verification time');
select tests.fails($$insert into public.payments (user_id, purpose, plan_id, provider, tx_ref, amount_minor, currency) values ('00000000-0000-4000-8000-0000000000c2', 'subscription', '50000000-0000-4000-8000-000000000001', 'chapa', 'TEST-TXREF-0001', 100000, 'ETB')$$,
                   'transaction references are unique');
insert into public.payments (user_id, purpose, plan_id, provider, tx_ref, provider_reference, amount_minor, currency, status, verified_at)
  values ('00000000-0000-4000-8000-0000000000c3', 'subscription', '50000000-0000-4000-8000-000000000001', 'telebirr', 'TEST-TXREF-0003', 'ABC123XYZ9', 100000, 'ETB', 'under_review', null);
select tests.fails($$insert into public.payments (user_id, purpose, plan_id, provider, tx_ref, provider_reference, amount_minor, currency) values ('00000000-0000-4000-8000-0000000000c4', 'subscription', '50000000-0000-4000-8000-000000000001', 'telebirr', 'TEST-TXREF-0004', 'abc123xyz9', 100000, 'ETB')$$,
                   'the same provider transaction (e.g. a Telebirr receipt) cannot be submitted twice, case-insensitively');
insert into public.subscription_periods (subscription_id, kind, period_start, period_end, payment_id)
  values ('60000000-0000-4000-8000-0000000000c3', 'initial', now(), now() + interval '30 days', (select id from public.payments where tx_ref = 'TEST-TXREF-0003'));
select tests.fails($$insert into public.subscription_periods (subscription_id, kind, period_start, period_end, payment_id) values ('60000000-0000-4000-8000-0000000000c3', 'renewal', now(), now() + interval '30 days', (select id from public.payments where tx_ref = 'TEST-TXREF-0003'))$$,
                   'one payment can extend a membership only once (idempotent fulfilment)');
select tests.fails($$insert into public.notifications (user_id, type, title, link_path) values ('00000000-0000-4000-8000-0000000000c2', 'test.type', 'x', '//evil.example')$$,
                   'notification links must be internal paths (no open redirect)');
select tests.fails($$update public.payment_events set details = '{}' where id = 1$$, 'payment history is append-only (update via service code)');
select tests.fails($$delete from public.payment_events$$, 'payment history is append-only (delete)');

-- =============================================================================
-- VISITOR (anon)
-- =============================================================================
begin;
set local role anon;
select tests.ok(tests.rows('select 1 from public.courses') = 3, 'visitor sees the 3 published courses, not the draft');
select tests.ok(tests.rows('select 1 from public.lessons') = 4, 'visitor sees published lesson outlines of published courses only');
select tests.ok(tests.rows('select 1 from public.lesson_contents') = 1, 'visitor reads only the free-preview lesson content');
select tests.ok(tests.rows('select 1 from public.subscription_plans') = 1, 'visitor sees public plans only');
select tests.ok(tests.rows('select 1 from public.platform_settings') = 19, 'visitor reads only public settings (branding, site content)');
select tests.ok(tests.rows($$select 1 from public.platform_settings where key like 'payments.%'$$) = 0, 'visitor cannot see payment channel flags');
select tests.fails('select 1 from public.profiles', 'visitor cannot read profiles');
select tests.fails('select 1 from public.payments', 'visitor cannot read payments');
select tests.fails('select 1 from public.subscriptions', 'visitor cannot read subscriptions');
select tests.fails('select 1 from public.videos', 'visitor cannot read video records');
select tests.fails('select 1 from public.admin_audit_logs', 'visitor cannot read the audit log');
select tests.fails($$insert into public.course_enrollments (user_id, course_id, source) values ('00000000-0000-4000-8000-0000000000c1', '30000000-0000-4000-8000-0000000000c4', 'free')$$,
                   'visitor cannot create enrollments');
rollback;

-- =============================================================================
-- REGISTERED STUDENT (s1: account, no membership)
-- =============================================================================
begin;
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select tests.ok(tests.rows('select 1 from public.lesson_contents') = 1, 'registered student without membership reads only preview content');
select tests.ok(tests.rows('select 1 from public.profiles') = 1, 'registered student sees only their own profile');
select tests.ok(tests.rows('select 1 from public.payments') = 0, 'registered student sees no one else''s payments');
select tests.ok(tests.rows('select 1 from public.user_roles') = 1, 'registered student sees only their own role');
update public.profiles set full_name = 'Renamed Student' where id = '00000000-0000-4000-8000-0000000000c1';
select tests.ok((select full_name from public.profiles where id = '00000000-0000-4000-8000-0000000000c1') = 'Renamed Student', 'student can edit their own name');
select tests.ok(tests.rows($$select 1 from public.profiles where id = '00000000-0000-4000-8000-0000000000c2'$$) = 0, 'student cannot see another student');
select tests.fails($$update public.profiles set account_status = 'active' where id = '00000000-0000-4000-8000-0000000000c1'$$, 'student cannot change their account status');
select tests.fails($$update public.profiles set email = 'x@example.test' where id = '00000000-0000-4000-8000-0000000000c1'$$, 'student cannot change the profile email copy');
select tests.fails($$insert into public.user_roles (user_id, role_code, granted_by) values ('00000000-0000-4000-8000-0000000000c1', 'admin', '00000000-0000-4000-8000-0000000000c1')$$,
                   'student cannot grant themselves the admin role');
select tests.fails($$insert into public.subscriptions (user_id, plan_id, source, current_period_start, current_period_end, granted_by) values ('00000000-0000-4000-8000-0000000000c1', '50000000-0000-4000-8000-000000000001', 'admin_grant', now(), now() + interval '30 days', '00000000-0000-4000-8000-0000000000c1')$$,
                   'student cannot create a membership for themselves');
select tests.fails($$insert into public.course_enrollments (user_id, course_id, source, granted_by) values ('00000000-0000-4000-8000-0000000000c1', '30000000-0000-4000-8000-0000000000c2', 'admin_grant', '00000000-0000-4000-8000-0000000000c1')$$,
                   'student cannot enroll themselves in a paid course');
select tests.fails($$insert into public.payments (user_id, purpose, plan_id, provider, tx_ref, amount_minor, currency, status, verified_at) values ('00000000-0000-4000-8000-0000000000c1', 'subscription', '50000000-0000-4000-8000-000000000001', 'chapa', 'FAKE-TXREF-01', 1, 'ETB', 'succeeded', now())$$,
                   'student cannot write a "successful" payment');
select tests.denied($$update public.courses set is_free = true where id = '30000000-0000-4000-8000-0000000000c2'$$, 'student cannot make a paid course free');
select tests.ok(tests.rows($$select 1 from public.courses where id = '30000000-0000-4000-8000-0000000000c2' and is_free$$) = 0, 'paid course is still paid');
select tests.denied($$update public.platform_settings set value = 'true' where key = 'payments.chapa_enabled'$$, 'student cannot change platform settings');
rollback;

-- =============================================================================
-- ACTIVE SUBSCRIBER enrolled in C1 (s2)
-- =============================================================================
begin;
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select tests.ok(tests.rows($$select 1 from public.lesson_contents where lesson_id = '40000000-0000-4000-8000-000000000011'$$) = 1, 'enrolled subscriber reads paid lesson content of the plan course');
select tests.ok(tests.rows($$select 1 from public.lesson_contents where lesson_id = '40000000-0000-4000-8000-000000000021'$$) = 0, 'subscriber cannot read a course outside their plan/enrollment');
select tests.ok(tests.rows($$select 1 from public.lesson_contents where lesson_id = '40000000-0000-4000-8000-000000000012'$$) = 0, 'subscriber cannot read a draft lesson');
select tests.ok(tests.rows('select 1 from public.subscriptions') = 1, 'subscriber sees only their own membership');
select tests.ok(tests.rows('select 1 from public.payments') = 1, 'subscriber sees their own payment');
select tests.ok(tests.rows('select 1 from public.admin_audit_logs') = 0, 'subscriber sees no audit log entries');
select tests.ok(tests.rows('select 1 from public.payment_events') = 0, 'subscriber cannot read raw payment events');
select tests.fails($$insert into public.user_roles (user_id, role_code, granted_by) values ('00000000-0000-4000-8000-0000000000c2', 'admin', '00000000-0000-4000-8000-0000000000c2')$$,
                   'active subscriber does not get administrator permissions');
select tests.denied($$update public.subscriptions set current_period_end = now() + interval '10 years' where user_id = '00000000-0000-4000-8000-0000000000c2'$$,
                   'subscriber cannot extend their own membership');
update public.notifications set read_at = now() where id = '80000000-0000-4000-8000-0000000000c2';
select tests.ok((select read_at is not null from public.notifications where id = '80000000-0000-4000-8000-0000000000c2'), 'user can mark their notification read');
select tests.fails($$update public.notifications set title = 'changed' where id = '80000000-0000-4000-8000-0000000000c2'$$, 'user cannot rewrite a notification');
rollback;

-- =============================================================================
-- SUBSCRIBER NOT ENROLLED (s3), EXPIRED (s4), SUSPENDED (s5), FREE COURSE (s6)
-- =============================================================================
begin;
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c3","role":"authenticated"}', true);
select tests.ok(tests.rows($$select 1 from public.lesson_contents where lesson_id = '40000000-0000-4000-8000-000000000011'$$) = 0,
                'a membership alone does not unlock a course: an enrollment is required');
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c4","role":"authenticated"}', true);
select tests.ok(tests.rows($$select 1 from public.lesson_contents where lesson_id = '40000000-0000-4000-8000-000000000011'$$) = 0,
                'expired membership: access ends at current_period_end even while status still says active');
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c5","role":"authenticated"}', true);
select tests.ok(tests.rows($$select 1 from public.lesson_contents where lesson_id = '40000000-0000-4000-8000-000000000011'$$) = 0,
                'suspended account loses paid access');
select tests.denied($$update public.profiles set full_name = 'x' where id = '00000000-0000-4000-8000-0000000000c5'$$,
                   'suspended account cannot edit its profile');
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c6","role":"authenticated"}', true);
select tests.ok(tests.rows($$select 1 from public.lesson_contents where lesson_id = '40000000-0000-4000-8000-000000000041'$$) = 1,
                'free-course enrollment unlocks the free course');
rollback;

-- entitlement follows catalog changes (owner changes, then re-check as student)
begin;
delete from public.plan_courses where plan_id = '50000000-0000-4000-8000-000000000001' and course_id = '30000000-0000-4000-8000-0000000000c1';
update public.courses set is_free = false where id = '30000000-0000-4000-8000-0000000000c4';
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select tests.ok(tests.rows($$select 1 from public.lesson_contents where lesson_id = '40000000-0000-4000-8000-000000000011'$$) = 0,
                'removing a course from a plan removes access that came from that plan');
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c6","role":"authenticated"}', true);
select tests.ok(tests.rows($$select 1 from public.lesson_contents where lesson_id = '40000000-0000-4000-8000-000000000041'$$) = 0,
                'a course that stops being free stops granting free enrollments access');
rollback;

-- =============================================================================
-- INSTRUCTOR (i1: teaches C1 and draft C3)
-- =============================================================================
begin;
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select tests.ok(tests.rows($$select 1 from public.courses where id = '30000000-0000-4000-8000-0000000000c3'$$) = 1, 'instructor sees their draft course');
select tests.ok(tests.rows($$select 1 from public.lesson_contents where lesson_id in ('40000000-0000-4000-8000-000000000012', '40000000-0000-4000-8000-000000000031')$$) = 2,
                'instructor reads draft content of their own courses');
select tests.ok(tests.rows($$select 1 from public.lesson_contents where lesson_id = '40000000-0000-4000-8000-000000000021'$$) = 0,
                'instructor gets no paid access to courses they do not teach');
select tests.ok(tests.rows('select 1 from public.course_enrollments') = 3, 'instructor sees enrollments of their courses only');
select tests.ok(tests.rows($$select 1 from public.profiles where id = '00000000-0000-4000-8000-0000000000c2'$$) = 1, 'instructor sees their enrolled student');
select tests.ok(tests.rows($$select 1 from public.profiles where id = '00000000-0000-4000-8000-0000000000c6'$$) = 0, 'instructor does not see students of other courses');
update public.lessons set title = 'Edited by instructor' where id = '40000000-0000-4000-8000-000000000012';
select tests.ok((select title from public.lessons where id = '40000000-0000-4000-8000-000000000012') = 'Edited by instructor', 'instructor edits lessons of their course');
select tests.denied($$update public.lessons set title = 'x' where id = '40000000-0000-4000-8000-000000000021'$$,
                    'instructor cannot edit lessons of a course they do not teach');
select tests.denied($$update public.courses set status = 'published', published_at = now() where id = '30000000-0000-4000-8000-0000000000c3'$$,
                   'instructor cannot publish or edit course settings (admin only)');
select tests.ok(tests.rows('select 1 from public.admin_audit_logs') = 0, 'instructor cannot read the audit log');
select tests.ok(tests.rows('select 1 from public.payments') = 0, 'instructor cannot read payments');
select tests.fails($$insert into public.user_roles (user_id, role_code, granted_by) values ('00000000-0000-4000-8000-0000000000b1', 'admin', '00000000-0000-4000-8000-0000000000b1')$$,
                   'instructor cannot promote themselves');
rollback;

-- =============================================================================
-- ADMINISTRATOR (a1)
-- =============================================================================
begin;
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select tests.ok(tests.rows('select 1 from public.profiles') = 8, 'admin reads all profiles');
select tests.ok(tests.rows('select 1 from public.lesson_contents') = 6, 'admin reads all lesson content');
select tests.ok(tests.rows('select 1 from public.payments') = 2, 'admin reads all payments');
select tests.ok(tests.rows('select 1 from public.payment_events') = 1, 'admin reads payment events');
update public.platform_settings set value = '"admin@example.test"', updated_by = '00000000-0000-4000-8000-0000000000a1' where key = 'branding.contact_email';
select tests.ok(exists (select 1 from public.admin_audit_logs where action = 'platform_settings.update' and actor_id = '00000000-0000-4000-8000-0000000000a1'),
                'settings change is written to the audit log with the acting admin');
insert into public.user_roles (user_id, role_code, granted_by) values ('00000000-0000-4000-8000-0000000000c1', 'instructor', '00000000-0000-4000-8000-0000000000a1');
select tests.ok(exists (select 1 from public.admin_audit_logs where action = 'user_roles.insert' and entity_id = '00000000-0000-4000-8000-0000000000c1:instructor'),
                'role grants are audited');
select tests.fails($$update public.admin_audit_logs set summary = 'tampered'$$, 'admin cannot edit the audit log');
select tests.fails($$delete from public.admin_audit_logs$$, 'admin cannot delete the audit log');
select tests.fails($$delete from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000a1' and role_code = 'admin'$$,
                   'the last administrator cannot be removed');
select tests.fails($$insert into public.payments (user_id, purpose, plan_id, provider, tx_ref, amount_minor, currency) values ('00000000-0000-4000-8000-0000000000c1', 'subscription', '50000000-0000-4000-8000-000000000001', 'manual', 'ADMIN-TXREF-01', 1, 'ETB')$$,
                   'even an admin cannot write payments directly (server-side flow only)');
select tests.fails($$update public.profiles set account_status = 'suspended' where id = '00000000-0000-4000-8000-0000000000c2'$$,
                   'suspension is not a direct table edit, even for admins: it goes through the server (profile status + Auth ban + audit)');
rollback;

-- suspending a staff account removes its permissions immediately
begin;
update public.profiles set account_status = 'suspended' where id = '00000000-0000-4000-8000-0000000000b1';
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select tests.ok(tests.rows($$select 1 from public.courses where id = '30000000-0000-4000-8000-0000000000c3'$$) = 0, 'suspended instructor loses staff access');
rollback;

-- status changes by the owner/server are audited too
update public.profiles set account_status = 'active' where id = '00000000-0000-4000-8000-0000000000c5';
select tests.ok(exists (select 1 from public.admin_audit_logs where action = 'profiles.update' and entity_id = '00000000-0000-4000-8000-0000000000c5'),
                'account status changes are audited');


-- =============================================================================
-- PHASE 2: terms acceptance, FAQ, contact messages, course search, enrollment,
-- course access, profile pictures and rate limits
-- =============================================================================
-- course text lists (objectives, requirements, plan benefits) reject blank or oversized items
select tests.fails($$update public.courses set requirements = array['   '] where id = '30000000-0000-4000-8000-0000000000c3'$$,
                   'a blank course requirement is rejected');
select tests.fails($$update public.courses set learning_objectives = array[repeat('x', 301)] where id = '30000000-0000-4000-8000-0000000000c3'$$,
                   'an over-long learning objective is rejected');
select tests.ok((select requirements = '{}' from public.courses where id = '30000000-0000-4000-8000-0000000000c3'),
                'courses have no requirements unless the school adds them');

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-0000000000d1', 'terms@example.test',    '{"full_name":"Terms Student","terms_version":"2026-12-draft"}'),
  ('00000000-0000-4000-8000-0000000000d2', 'badterms@example.test', '{"terms_version":"<script>alert(1)</script>"}');
select tests.ok((select terms_version = '2026-12-draft' and terms_accepted_at is not null from public.profiles where id = '00000000-0000-4000-8000-0000000000d1'),
                'terms acceptance at sign-up is recorded with its version');
select tests.ok((select terms_version is null and terms_accepted_at is null from public.profiles where id = '00000000-0000-4000-8000-0000000000d2'),
                'a malformed terms version in sign-up metadata is ignored');

-- fixtures written by the server / owner
insert into public.contact_messages (name, email, message) values ('Test Sender', 'sender@example.test', 'A test message from the contact form.');
insert into storage.objects (bucket_id, name, owner) values ('avatars', '00000000-0000-4000-8000-0000000000c2/avatar.png', '00000000-0000-4000-8000-0000000000c2');

-- VISITOR -------------------------------------------------------------------
begin;
set local role anon;
select tests.ok(tests.rows('select 1 from public.faq_items') = 7, 'visitor reads the published FAQ');
select tests.fails($$insert into public.faq_items (question, answer) values ('Spam?', 'spam')$$, 'visitor cannot write FAQ items');
select tests.fails('select 1 from public.contact_messages', 'visitor cannot read contact messages');
select tests.fails($$insert into public.contact_messages (name, email, message) values ('x', 'x@example.test', 'hello there friend')$$,
                   'visitor cannot write contact messages through the Data API (server only, rate limited)');
select tests.ok(tests.rows('select 1 from public.search_published_courses(null, null)') = 3, 'course search lists published courses only');
select tests.ok(tests.rows($$select 1 from public.search_published_courses('course one', null)$$) = 1, 'every search word must match');
select tests.ok(tests.rows($$select 1 from public.search_published_courses('%', null)$$) = 0, 'search treats % literally (no wildcard injection)');
select tests.ok(tests.rows($$select 1 from public.search_published_courses('three', null)$$) = 0, 'search never returns a draft course');
select tests.ok(tests.rows($$select 1 from public.search_published_courses('test instructor', null)$$) = 1, 'search matches instructor names');
select tests.ok(tests.rows($$select 1 from public.search_published_courses(null, 'test-category')$$) = 3, 'category filter returns that category''s published courses');
select tests.ok(tests.rows($$select 1 from public.search_published_courses(null, 'no-such-category')$$) = 0, 'an unknown category returns nothing');
select tests.fails($$select public.enroll_in_course('30000000-0000-4000-8000-0000000000c4')$$, 'visitor cannot enroll');
select tests.fails($$select * from public.my_course_access(array['30000000-0000-4000-8000-0000000000c1'::uuid])$$, 'visitor cannot query course access');
select tests.fails($$select public.consume_rate_limit('login:abcdefghijklmnopqrstuv', 5, 60)$$, 'visitor cannot touch rate-limit counters');
select tests.ok(tests.rows($$select 1 from storage.objects where bucket_id = 'avatars'$$) = 0, 'visitor cannot see profile pictures');
rollback;

-- REGISTERED STUDENT (s1) ---------------------------------------------------
begin;
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select tests.ok((public.enroll_in_course('30000000-0000-4000-8000-0000000000c4') ->> 'source') = 'free', 'a registered student can enroll in a free course');
select tests.ok(tests.rows($$select 1 from public.course_enrollments where course_id = '30000000-0000-4000-8000-0000000000c4'$$) = 1, 'the new free enrollment belongs to the student');
select tests.ok((public.enroll_in_course('30000000-0000-4000-8000-0000000000c4') ->> 'created')::boolean = false, 'enrolling twice is idempotent');
select tests.fails($$select public.enroll_in_course('30000000-0000-4000-8000-0000000000c1')$$, 'a student without a membership cannot enroll in a paid course');
select tests.fails($$select public.enroll_in_course('30000000-0000-4000-8000-0000000000c3')$$, 'nobody can enroll in a draft course');
select tests.ok((select bool_and(has_access) from public.my_course_access(array['30000000-0000-4000-8000-0000000000c4'::uuid])), 'the free enrollment grants access');
select tests.ok(not (select bool_or(has_access) from public.my_course_access(array['30000000-0000-4000-8000-0000000000c1'::uuid, '30000000-0000-4000-8000-0000000000c2'::uuid])), 'no access to paid courses');
select tests.fails($$update public.profiles set terms_version = 'v9', terms_accepted_at = now() where id = '00000000-0000-4000-8000-0000000000c1'$$,
                   'student cannot rewrite their terms acceptance');
select tests.fails($$update public.profiles set avatar_path = '00000000-0000-4000-8000-0000000000c2/avatar.png' where id = '00000000-0000-4000-8000-0000000000c1'$$,
                   'a profile picture path must be inside the student''s own folder');
update public.profiles set avatar_path = '00000000-0000-4000-8000-0000000000c1/avatar.png' where id = '00000000-0000-4000-8000-0000000000c1';
insert into storage.objects (bucket_id, name, owner) values ('avatars', '00000000-0000-4000-8000-0000000000c1/avatar.png', '00000000-0000-4000-8000-0000000000c1');
select tests.ok(tests.rows($$select 1 from storage.objects where bucket_id = 'avatars'$$) = 1, 'student sees only their own profile picture');
select tests.fails($$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-4000-8000-0000000000c2/other.png')$$,
                   'student cannot upload into another student''s folder');
select tests.denied($$delete from storage.objects where name = '00000000-0000-4000-8000-0000000000c2/avatar.png'$$, 'student cannot delete another student''s picture');
select tests.fails($$insert into storage.objects (bucket_id, name) values ('course-media', 'covers/x.png')$$, 'student cannot upload course media');
select tests.ok(tests.rows('select 1 from public.contact_messages') = 0, 'student cannot read contact messages');
select tests.denied($$update public.faq_items set answer = 'changed'$$, 'student cannot edit the FAQ');
rollback;

-- ACTIVE MEMBER NOT YET ENROLLED (s3) ---------------------------------------
begin;
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c3","role":"authenticated"}', true);
select tests.ok((public.enroll_in_course('30000000-0000-4000-8000-0000000000c1') ->> 'source') = 'subscription', 'an active member enrolls in a course included in their plan');
select tests.ok((select has_access from public.my_course_access(array['30000000-0000-4000-8000-0000000000c1'::uuid])), 'the member now has access to it');
select tests.fails($$select public.enroll_in_course('30000000-0000-4000-8000-0000000000c2')$$, 'a member cannot enroll in a course outside their plan');
rollback;

-- a member still sees a plan they hold after it is unlisted; others do not
begin;
update public.subscription_plans set is_public = false where id = '50000000-0000-4000-8000-000000000001';
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c3","role":"authenticated"}', true);
select tests.ok(tests.rows($$select 1 from public.subscription_plans where id = '50000000-0000-4000-8000-000000000001'$$) = 1, 'a member still sees the (now unlisted) plan they hold');
select tests.ok(tests.rows($$select 1 from public.plan_courses where plan_id = '50000000-0000-4000-8000-000000000001'$$) = 1, 'and the courses it includes');
select tests.ok(tests.rows($$select 1 from public.subscription_plans where id = '50000000-0000-4000-8000-000000000002'$$) = 0, 'but not other unlisted plans');
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select tests.ok(tests.rows($$select 1 from public.subscription_plans where id = '50000000-0000-4000-8000-000000000001'$$) = 0, 'a non-member does not see an unlisted plan');
rollback;

-- EXPIRED MEMBER (s4), then the same student with a new membership ----------
begin;
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c4","role":"authenticated"}', true);
select tests.fails($$select public.enroll_in_course('30000000-0000-4000-8000-0000000000c1')$$, 'an expired member cannot (re-)enroll in a plan course');
rollback;
begin;
insert into public.subscription_plans (id, code, name, price_minor, duration_days) values
  ('50000000-0000-4000-8000-000000000003', 'second-plan', 'Second Plan', 100000, 30);
insert into public.plan_courses (plan_id, course_id) values ('50000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-0000000000c1');
insert into public.subscriptions (user_id, plan_id, status, source, current_period_start, current_period_end) values
  ('00000000-0000-4000-8000-0000000000c4', '50000000-0000-4000-8000-000000000003', 'active', 'admin_grant', now() - interval '1 day', now() + interval '29 days');
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c4","role":"authenticated"}', true);
select tests.ok((select (r ->> 'created')::boolean = false and r ->> 'source' = 'subscription' from (select public.enroll_in_course('30000000-0000-4000-8000-0000000000c1') as r) x),
                'a returning member''s old enrollment is re-based on the new membership');
select tests.ok((select has_access from public.my_course_access(array['30000000-0000-4000-8000-0000000000c1'::uuid])), 'and grants access again');
rollback;

-- SUSPENDED and REVOKED ------------------------------------------------------
begin;
update public.profiles set account_status = 'suspended' where id = '00000000-0000-4000-8000-0000000000c6';
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c6","role":"authenticated"}', true);
select tests.fails($$select public.enroll_in_course('30000000-0000-4000-8000-0000000000c4')$$, 'a suspended account cannot enroll');
select tests.fails($$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-4000-8000-0000000000c6/a.png')$$, 'a suspended account cannot upload');
rollback;
begin;
update public.course_enrollments set status = 'revoked' where user_id = '00000000-0000-4000-8000-0000000000c6' and course_id = '30000000-0000-4000-8000-0000000000c4';
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c6","role":"authenticated"}', true);
select tests.fails($$select public.enroll_in_course('30000000-0000-4000-8000-0000000000c4')$$, 'a revoked enrollment cannot be re-opened by the student');
rollback;

-- ADMINISTRATOR ---------------------------------------------------------------
begin;
set local role authenticated;
select from set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select tests.ok(tests.rows('select 1 from public.contact_messages') = 1, 'admin reads contact messages');
insert into public.faq_items (question, answer, is_published) values ('Draft question?', 'Draft answer.', false);
select tests.ok(tests.rows('select 1 from public.faq_items') = 8, 'admin sees unpublished FAQ items too');
select tests.ok(exists (select 1 from public.admin_audit_logs where action = 'faq_items.insert' and actor_id = '00000000-0000-4000-8000-0000000000a1'), 'FAQ changes are audited');
insert into storage.objects (bucket_id, name) values ('course-media', 'covers/course-one.png');
select tests.ok(tests.rows($$select 1 from storage.objects where bucket_id = 'avatars'$$) = 1, 'admin can read profile pictures');
rollback;

-- SERVER (secret key): rate limits -------------------------------------------
begin;
set local role service_role;
select tests.ok(public.consume_rate_limit('test:abcdefghijklmnopqrstuv', 2, 60), 'rate limit: first request allowed');
select tests.ok(public.consume_rate_limit('test:abcdefghijklmnopqrstuv', 2, 60), 'rate limit: second request allowed');
select tests.ok(not public.consume_rate_limit('test:abcdefghijklmnopqrstuv', 2, 60), 'rate limit: third request in the window refused');
select tests.ok(public.consume_rate_limit('test:zyxwvutsrqponmlkjihgf', 2, 60), 'rate limits are counted per bucket');
select tests.fails($$select public.consume_rate_limit('login:203.0.113.9', 2, 60)$$, 'raw IPs or emails are rejected as rate-limit keys (hash them)');
rollback;

\echo
\echo 'All database authorization tests passed.'
