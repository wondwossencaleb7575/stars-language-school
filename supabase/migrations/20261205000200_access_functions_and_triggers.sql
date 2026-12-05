-- =============================================================================
-- Stars Language School — Digital Learning Platform
-- Migration 20261205000200: access-check functions, account triggers, integrity triggers
--
-- Developed by Eagle Labs. See docs/SECURITY_ARCHITECTURE.md.
--
-- All helper functions live in the non-exposed "private" schema, are SECURITY
-- DEFINER (so policies can consult tables the caller cannot read) and pin
-- search_path to '' (every name below is schema-qualified).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Identity helpers (always about the CURRENT user: auth.uid())
-- -----------------------------------------------------------------------------

create or replace function private.is_active_account()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.account_status = 'active'
  );
$$;

-- True when the current user holds the role AND the account is active.
-- Suspending an account therefore removes every staff permission at once.
create or replace function private.has_role(p_role text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
    where ur.user_id = (select auth.uid())
      and ur.role_code = p_role
      and p.account_status = 'active'
  );
$$;

create or replace function private.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.has_role('admin');
$$;

-- The current user is an active instructor assigned to the course.
create or replace function private.is_instructor_of(p_course_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.has_role('instructor') and exists (
    select 1
    from public.course_instructors ci
    join public.instructors i on i.id = ci.instructor_id
    where ci.course_id = p_course_id
      and i.profile_id = (select auth.uid())
      and i.is_active
  );
$$;

-- The given user is enrolled in at least one course the current user teaches.
create or replace function private.is_student_of_current_instructor(p_user_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.has_role('instructor') and exists (
    select 1
    from public.course_enrollments e
    join public.course_instructors ci on ci.course_id = e.course_id
    join public.instructors i on i.id = ci.instructor_id
    where e.user_id = p_user_id
      and i.profile_id = (select auth.uid())
      and i.is_active
  );
$$;

-- -----------------------------------------------------------------------------
-- Entitlement: does the CURRENT user hold valid access to a course right now?
--
--   Students -> Memberships -> Course Enrollments -> Courses -> Lessons -> Videos
--
-- An enrollment grants access only while the thing it came from is still valid:
--   free          the course is still marked free
--   subscription  the subscription is active, inside its paid period, and its plan
--                 still includes the course
--   purchase      (optional access_expires_at not passed)
--   admin_grant   (optional access_expires_at not passed)
-- and the account is active. Nothing here trusts a cached "is subscriber" flag.
-- -----------------------------------------------------------------------------
create or replace function private.has_course_access(p_course_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.is_active_account() and exists (
    select 1
    from public.course_enrollments e
    join public.courses c on c.id = e.course_id
    left join public.subscriptions s on s.id = e.subscription_id
    where e.user_id = (select auth.uid())
      and e.course_id = p_course_id
      and e.status in ('active', 'completed')
      and (e.access_expires_at is null or e.access_expires_at > now())
      and case e.source
            when 'free' then c.is_free
            when 'subscription' then
                  s.user_id = e.user_id
              and s.status = 'active'
              and s.current_period_start <= now()
              and s.current_period_end > now()
              and (
                    exists (select 1 from public.subscription_plans sp
                            where sp.id = s.plan_id and sp.grants_all_courses)
                 or exists (select 1 from public.plan_courses pc
                            where pc.plan_id = s.plan_id and pc.course_id = e.course_id)
                  )
            when 'purchase' then true
            when 'admin_grant' then true
            else false
          end
  );
$$;

-- May the CURRENT user (or visitor) see a lesson's protected material: its body,
-- resources and video playback token?
create or replace function private.can_view_lesson_content(p_lesson_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.lessons l
    join public.courses c on c.id = l.course_id
    where l.id = p_lesson_id
      and (
            private.is_admin()
         or private.is_instructor_of(l.course_id)
         or (
                  l.status = 'published'
              and c.status = 'published'
              and (l.is_preview or private.has_course_access(l.course_id))
            )
          )
  );
$$;

-- Course-scoped staff check used by catalog policies.
create or replace function private.can_manage_course(p_course_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.is_admin() or private.is_instructor_of(p_course_id);
$$;

-- Helper functions are callable only from SQL (policies); the private schema is
-- not exposed over HTTP. Revoke the default PUBLIC execute and grant explicitly.
revoke all on all functions in schema private from public;
grant usage on schema private to anon, authenticated, service_role;
grant execute on function
  private.is_active_account(),
  private.has_role(text),
  private.is_admin(),
  private.is_instructor_of(uuid),
  private.is_student_of_current_instructor(uuid),
  private.has_course_access(uuid),
  private.can_view_lesson_content(uuid),
  private.can_manage_course(uuid)
to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- New account: create the profile and the 'student' role.
-- Only the display name is read from sign-up metadata (which the user controls);
-- roles are NEVER read from it.
-- -----------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    nullif(btrim(left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120)), '')
  );
  insert into public.user_roles (user_id, role_code) values (new.id, 'student');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.sync_profile_email()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function private.sync_profile_email();

-- -----------------------------------------------------------------------------
-- Never leave the platform without an administrator.
-- -----------------------------------------------------------------------------
create or replace function private.protect_last_admin()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if old.role_code = 'admin' and not exists (
       select 1 from public.user_roles
       where role_code = 'admin' and user_id <> old.user_id
     ) then
    raise exception 'The last administrator role cannot be removed'
      using errcode = 'check_violation';
  end if;
  return old;
end;
$$;

create trigger user_roles_protect_last_admin
  before delete on public.user_roles
  for each row execute function private.protect_last_admin();

-- -----------------------------------------------------------------------------
-- Append-only tables: history cannot be edited or deleted through the API, even
-- with the service role. (A database owner can still alter the table; that is an
-- operational control documented in docs/SECURITY_ARCHITECTURE.md.)
-- -----------------------------------------------------------------------------
create or replace function private.reject_modification()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = 'insufficient_privilege';
end;
$$;

create trigger admin_audit_logs_append_only
  before update or delete on public.admin_audit_logs
  for each row execute function private.reject_modification();

create trigger payment_events_append_only
  before update or delete on public.payment_events
  for each row execute function private.reject_modification();

-- -----------------------------------------------------------------------------
-- Automatic audit trail for security-sensitive administrative tables.
-- Records who (auth.uid(); null when the server's service role acted, in which
-- case the server writes its own audit row with the acting administrator).
-- -----------------------------------------------------------------------------
create or replace function private.audit_row_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_id  text;
begin
  -- profiles: only status changes are administrative events
  if tg_table_name = 'profiles' and (v_old ->> 'account_status') is not distinct from (v_new ->> 'account_status') then
    return null;
  end if;

  v_id := coalesce(v_row ->> 'id', v_row ->> 'key',
                   nullif(concat_ws(':', v_row ->> 'user_id', v_row ->> 'role_code'), ''),
                   nullif(concat_ws(':', v_row ->> 'plan_id', v_row ->> 'course_id'), ''));

  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, before_data, after_data)
  values ((select auth.uid()), tg_table_name || '.' || lower(tg_op), tg_table_name, left(v_id, 100), v_old, v_new);
  return null;
end;
$$;

create trigger user_roles_audit after insert or update or delete on public.user_roles
  for each row execute function private.audit_row_change();
create trigger platform_settings_audit after insert or update or delete on public.platform_settings
  for each row execute function private.audit_row_change();
create trigger subscription_plans_audit after insert or update or delete on public.subscription_plans
  for each row execute function private.audit_row_change();
create trigger plan_courses_audit after insert or update or delete on public.plan_courses
  for each row execute function private.audit_row_change();
create trigger profiles_status_audit after update of account_status on public.profiles
  for each row execute function private.audit_row_change();

revoke all on function
  private.handle_new_user(),
  private.sync_profile_email(),
  private.protect_last_admin(),
  private.reject_modification(),
  private.audit_row_change(),
  private.set_updated_at()
from public;
