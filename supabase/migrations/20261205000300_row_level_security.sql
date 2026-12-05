-- =============================================================================
-- Stars Language School — Digital Learning Platform
-- Migration 20261205000300: Row Level Security and table privileges
--
-- Developed by Eagle Labs. The authorization matrix these policies implement is in
-- docs/SECURITY_ARCHITECTURE.md; supabase/tests/rls_test.sql proves it.
--
-- Two independent locks on every table:
--   1. Privileges: anon/authenticated get only the operations listed here
--      (column-limited where a user may edit part of a row). Everything else is
--      refused before RLS is even consulted.
--   2. Row Level Security: enabled on every table; a row is visible/changeable only
--      if a policy says so. No policy = no access.
-- The service_role key (server only) bypasses RLS and is reserved for trusted
-- system work: verified payment fulfilment, webhooks, scheduled jobs, provisioning.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Start from zero: no implicit access for API roles on anything in public.
-- -----------------------------------------------------------------------------
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated, public;
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated, public;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- -----------------------------------------------------------------------------
-- Enable RLS everywhere
-- -----------------------------------------------------------------------------
alter table public.roles                 enable row level security;
alter table public.profiles              enable row level security;
alter table public.user_roles            enable row level security;
alter table public.instructors           enable row level security;
alter table public.course_categories     enable row level security;
alter table public.courses               enable row level security;
alter table public.course_instructors    enable row level security;
alter table public.course_modules        enable row level security;
alter table public.videos                enable row level security;
alter table public.lessons               enable row level security;
alter table public.lesson_contents       enable row level security;
alter table public.lesson_resources      enable row level security;
alter table public.subscription_plans    enable row level security;
alter table public.plan_courses          enable row level security;
alter table public.payments              enable row level security;
alter table public.payment_events        enable row level security;
alter table public.refunds               enable row level security;
alter table public.webhook_events        enable row level security;
alter table public.subscriptions         enable row level security;
alter table public.subscription_periods  enable row level security;
alter table public.course_enrollments    enable row level security;
alter table public.video_watch_history   enable row level security;
alter table public.learning_progress     enable row level security;
alter table public.notifications         enable row level security;
alter table public.admin_audit_logs      enable row level security;
alter table public.platform_settings     enable row level security;

-- =============================================================================
-- IDENTITY & ACCESS
-- =============================================================================

-- roles: reference data
grant select on public.roles to authenticated;
create policy "Signed-in users can read the role list" on public.roles
  for select to authenticated using (true);

-- profiles: own row; admins all; instructors their own students.
-- Users may edit only presentation fields (column-level grant); status, email and
-- timestamps are changed by the server / administrators only.
grant select on public.profiles to authenticated;
grant update (full_name, display_name, phone, preferred_locale, avatar_path) on public.profiles to authenticated;
create policy "Users read their own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Admins read all profiles" on public.profiles
  for select to authenticated using ((select private.is_admin()));
create policy "Instructors read profiles of their students" on public.profiles
  for select to authenticated using (private.is_student_of_current_instructor(id));
create policy "Active users update their own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and (select private.is_active_account()))
  with check (id = (select auth.uid()));

-- user_roles: read own; admins read all and grant/revoke (audited by trigger).
-- Nobody can grant themselves a role: insert/delete require is_admin().
grant select, insert, delete on public.user_roles to authenticated;
create policy "Users read their own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Admins read all roles" on public.user_roles
  for select to authenticated using ((select private.is_admin()));
create policy "Admins grant roles" on public.user_roles
  for insert to authenticated
  with check ((select private.is_admin()) and granted_by = (select auth.uid()));
create policy "Admins revoke roles" on public.user_roles
  for delete to authenticated using ((select private.is_admin()));

-- =============================================================================
-- CATALOG (public read of published material; staff write)
-- =============================================================================

-- instructors
grant select on public.instructors to anon, authenticated;
grant insert, update, delete on public.instructors to authenticated;
create policy "Anyone reads active instructors" on public.instructors
  for select to anon, authenticated using (is_active);
create policy "Admins read all instructors" on public.instructors
  for select to authenticated using ((select private.is_admin()));
create policy "Admins manage instructors" on public.instructors
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Instructors update their own public profile" on public.instructors
  for update to authenticated
  using (profile_id = (select auth.uid()) and (select private.has_role('instructor')))
  with check (profile_id = (select auth.uid()));

-- course_categories
grant select on public.course_categories to anon, authenticated;
grant insert, update, delete on public.course_categories to authenticated;
create policy "Anyone reads active categories" on public.course_categories
  for select to anon, authenticated using (is_active);
create policy "Admins manage categories" on public.course_categories
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- courses: published to everyone; drafts to the course's instructors and admins.
-- Creating, publishing and pricing courses is administrator-only.
grant select on public.courses to anon, authenticated;
grant insert, update, delete on public.courses to authenticated;
create policy "Anyone reads published courses" on public.courses
  for select to anon, authenticated using (status = 'published');
create policy "Course staff read their courses" on public.courses
  for select to authenticated using (private.can_manage_course(id));
create policy "Admins manage courses" on public.courses
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- course_instructors
grant select on public.course_instructors to anon, authenticated;
grant insert, update, delete on public.course_instructors to authenticated;
create policy "Anyone reads instructors of published courses" on public.course_instructors
  for select to anon, authenticated
  using (exists (select 1 from public.courses c where c.id = course_id and c.status = 'published'));
create policy "Course staff read their course assignments" on public.course_instructors
  for select to authenticated using (private.can_manage_course(course_id));
create policy "Admins assign instructors" on public.course_instructors
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- course_modules: outline of published courses is public; course staff manage.
grant select on public.course_modules to anon, authenticated;
grant insert, update, delete on public.course_modules to authenticated;
create policy "Anyone reads modules of published courses" on public.course_modules
  for select to anon, authenticated
  using (exists (select 1 from public.courses c where c.id = course_id and c.status = 'published'));
create policy "Course staff read modules" on public.course_modules
  for select to authenticated using (private.can_manage_course(course_id));
create policy "Course staff manage modules" on public.course_modules
  for all to authenticated
  using (private.can_manage_course(course_id)) with check (private.can_manage_course(course_id));

-- videos: metadata for staff only. Students never read this table: playback goes
-- through the server, which checks can_view_lesson_content() and issues a
-- short-lived signed token (docs/VIDEO_ARCHITECTURE.md).
grant select, insert, update on public.videos to authenticated;
create policy "Staff read videos" on public.videos
  for select to authenticated
  using ((select private.is_admin()) or (select private.has_role('instructor')));
create policy "Admins manage videos" on public.videos
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- lessons (outline): published lessons of published courses are public; staff
-- see and manage drafts of their courses. Publishing is enforced by the admin
-- workflow in Phase 3; instructors may prepare drafts.
grant select on public.lessons to anon, authenticated;
grant insert, update, delete on public.lessons to authenticated;
create policy "Anyone reads published lesson outlines" on public.lessons
  for select to anon, authenticated
  using (status = 'published'
         and exists (select 1 from public.courses c where c.id = course_id and c.status = 'published'));
create policy "Course staff read lessons" on public.lessons
  for select to authenticated using (private.can_manage_course(course_id));
create policy "Course staff manage lessons" on public.lessons
  for all to authenticated
  using (private.can_manage_course(course_id)) with check (private.can_manage_course(course_id));

-- lesson_contents / lesson_resources: the protected part of a lesson.
grant select on public.lesson_contents to anon, authenticated;
grant insert, update, delete on public.lesson_contents to authenticated;
create policy "Entitled users read lesson content" on public.lesson_contents
  for select to anon, authenticated using (private.can_view_lesson_content(lesson_id));
create policy "Course staff manage lesson content" on public.lesson_contents
  for all to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id and private.can_manage_course(l.course_id)))
  with check (exists (select 1 from public.lessons l where l.id = lesson_id and private.can_manage_course(l.course_id)));

grant select on public.lesson_resources to anon, authenticated;
grant insert, update, delete on public.lesson_resources to authenticated;
create policy "Entitled users read lesson resources" on public.lesson_resources
  for select to anon, authenticated using (private.can_view_lesson_content(lesson_id));
create policy "Course staff manage lesson resources" on public.lesson_resources
  for all to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id and private.can_manage_course(l.course_id)))
  with check (exists (select 1 from public.lessons l where l.id = lesson_id and private.can_manage_course(l.course_id)));

-- =============================================================================
-- MEMBERSHIPS & PAYMENTS
-- Students can READ their own records. They can never create or change a
-- subscription, enrollment-by-payment or payment directly: those are written by
-- the server after server-side provider verification (service role), or by an
-- administrator (audited).
-- =============================================================================

-- subscription_plans / plan_courses: public catalog of purchasable plans.
grant select on public.subscription_plans to anon, authenticated;
grant insert, update, delete on public.subscription_plans to authenticated;
create policy "Anyone reads public active plans" on public.subscription_plans
  for select to anon, authenticated using (is_public and is_active);
create policy "Admins manage plans" on public.subscription_plans
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

grant select on public.plan_courses to anon, authenticated;
grant insert, delete on public.plan_courses to authenticated;
create policy "Anyone reads courses of public plans" on public.plan_courses
  for select to anon, authenticated
  using (exists (select 1 from public.subscription_plans p where p.id = plan_id and p.is_public and p.is_active));
create policy "Admins manage plan courses" on public.plan_courses
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- payments: read own / admins read all. No insert/update grant at all.
grant select on public.payments to authenticated;
create policy "Users read their own payments" on public.payments
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Admins read all payments" on public.payments
  for select to authenticated using ((select private.is_admin()));

grant select on public.payment_events to authenticated;
create policy "Admins read payment events" on public.payment_events
  for select to authenticated using ((select private.is_admin()));

grant select on public.refunds to authenticated;
create policy "Users read refunds of their payments" on public.refunds
  for select to authenticated
  using (exists (select 1 from public.payments p where p.id = payment_id and p.user_id = (select auth.uid())));
create policy "Admins read all refunds" on public.refunds
  for select to authenticated using ((select private.is_admin()));

grant select on public.webhook_events to authenticated;
create policy "Admins read webhook events" on public.webhook_events
  for select to authenticated using ((select private.is_admin()));

-- subscriptions / subscription_periods: read own; admins read all and may grant,
-- extend, suspend or cancel (admin_grant source; audited by the server).
grant select on public.subscriptions to authenticated;
grant insert, update on public.subscriptions to authenticated;
create policy "Users read their own subscriptions" on public.subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Admins read all subscriptions" on public.subscriptions
  for select to authenticated using ((select private.is_admin()));
create policy "Admins grant subscriptions" on public.subscriptions
  for insert to authenticated
  with check ((select private.is_admin()) and source = 'admin_grant' and granted_by = (select auth.uid()));
create policy "Admins update subscriptions" on public.subscriptions
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

grant select, insert on public.subscription_periods to authenticated;
create policy "Users read their own subscription periods" on public.subscription_periods
  for select to authenticated
  using (exists (select 1 from public.subscriptions s where s.id = subscription_id and s.user_id = (select auth.uid())));
create policy "Admins read all subscription periods" on public.subscription_periods
  for select to authenticated using ((select private.is_admin()));
create policy "Admins add manual periods" on public.subscription_periods
  for insert to authenticated
  with check ((select private.is_admin()) and payment_id is null
              and kind in ('admin_grant', 'admin_extension') and created_by = (select auth.uid()));

-- course_enrollments: read own; instructors read their courses' enrollments;
-- admins manage. Student self-enrollment (free course, or a course included in an
-- active plan) is added in Phase 2 as a SECURITY DEFINER function that re-checks
-- eligibility; there is deliberately no student insert policy here.
grant select on public.course_enrollments to authenticated;
grant insert, update on public.course_enrollments to authenticated;
create policy "Users read their own enrollments" on public.course_enrollments
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Instructors read enrollments in their courses" on public.course_enrollments
  for select to authenticated using (private.is_instructor_of(course_id));
create policy "Admins read all enrollments" on public.course_enrollments
  for select to authenticated using ((select private.is_admin()));
create policy "Admins grant enrollments" on public.course_enrollments
  for insert to authenticated
  with check ((select private.is_admin()) and source = 'admin_grant' and granted_by = (select auth.uid()));
create policy "Admins update enrollments" on public.course_enrollments
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- =============================================================================
-- LEARNING ACTIVITY
-- Written by the server (Phase 5) after it re-checks lesson access; readable by the
-- student, the course's instructors and administrators.
-- =============================================================================
grant select on public.video_watch_history to authenticated;
create policy "Users read their own watch history" on public.video_watch_history
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Course staff read watch history of their lessons" on public.video_watch_history
  for select to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id and private.can_manage_course(l.course_id)));

grant select on public.learning_progress to authenticated;
create policy "Users read their own progress" on public.learning_progress
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Course staff read progress in their courses" on public.learning_progress
  for select to authenticated using (private.can_manage_course(course_id));

-- =============================================================================
-- NOTIFICATIONS, AUDIT, SETTINGS
-- =============================================================================

-- notifications: users read theirs and may only mark them read.
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "Users read their own notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users mark their own notifications read" on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- admin_audit_logs: administrators read; nobody edits (append-only trigger).
grant select on public.admin_audit_logs to authenticated;
create policy "Admins read the audit log" on public.admin_audit_logs
  for select to authenticated using ((select private.is_admin()));

-- platform_settings: public keys readable by everyone; admins read and change all.
grant select on public.platform_settings to anon, authenticated;
grant insert, update on public.platform_settings to authenticated;
create policy "Anyone reads public settings" on public.platform_settings
  for select to anon, authenticated using (is_public);
create policy "Admins read all settings" on public.platform_settings
  for select to authenticated using ((select private.is_admin()));
create policy "Admins change settings" on public.platform_settings
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()) and updated_by = (select auth.uid()));
