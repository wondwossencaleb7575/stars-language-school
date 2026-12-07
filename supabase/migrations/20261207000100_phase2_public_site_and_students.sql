-- =============================================================================
-- Stars Language School — Digital Learning Platform
-- Migration 20261207000100: Phase 2 (public website and student experience)
--
-- Developed by Eagle Labs for Stars Language School.
-- See docs/DATABASE_DESIGN.md §11 (Phase 2 additions).
--
-- Additive only: new columns with safe defaults, new tables, new functions,
-- one function body replaced (handle_new_user keeps its behaviour and adds terms
-- acceptance). Nothing is dropped or renamed. No business data is invented:
-- every content setting starts null and the only rows seeded are platform help
-- answers (FAQ) describing how this software works, for the school to review.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helper: validates text[] lists (learning objectives, plan benefits)
-- -----------------------------------------------------------------------------
create or replace function private.text_items_valid(p_items text[], p_max_items integer, p_max_length integer)
returns boolean
language sql immutable
set search_path = ''
as $$
  select coalesce(array_length(p_items, 1), 0) <= p_max_items
     and not exists (
       select 1 from unnest(p_items) as item
       where item is null or length(btrim(item)) = 0 or length(item) > p_max_length
     );
$$;
revoke all on function private.text_items_valid(text[], integer, integer) from public;
grant execute on function private.text_items_valid(text[], integer, integer) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Courses: learning objectives, requirements, configured duration, featured flag
-- -----------------------------------------------------------------------------
alter table public.courses
  add column learning_objectives text[] not null default '{}'
    constraint courses_learning_objectives_valid check (private.text_items_valid(learning_objectives, 20, 300)),
  add column requirements text[] not null default '{}'
    constraint courses_requirements_valid check (private.text_items_valid(requirements, 20, 300)),
  add column estimated_duration_minutes integer
    constraint courses_estimated_duration_valid check (estimated_duration_minutes is null or estimated_duration_minutes between 1 and 100000),
  add column is_featured boolean not null default false;

comment on column public.courses.learning_objectives is 'What a student will be able to do after the course. Supplied by Stars Language School.';
comment on column public.courses.requirements is 'What a student needs before starting (prior level, materials). Supplied by Stars Language School.';
comment on column public.courses.estimated_duration_minutes is 'Configured total study time. Null = not shown.';
comment on column public.courses.is_featured is 'Shown in the homepage featured courses section.';

create index courses_featured_idx on public.courses (sort_order) where status = 'published' and is_featured;

-- -----------------------------------------------------------------------------
-- Membership plans: list of benefits shown on the plans page
-- -----------------------------------------------------------------------------
alter table public.subscription_plans
  add column benefits text[] not null default '{}'
    constraint subscription_plans_benefits_valid check (private.text_items_valid(benefits, 20, 200));

comment on column public.subscription_plans.benefits is 'Benefit lines shown on the membership page. Supplied by Stars Language School.';

-- -----------------------------------------------------------------------------
-- Profiles: terms acceptance recorded at registration; avatar inside own folder
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column terms_version text
    constraint profiles_terms_version_format check (terms_version is null or terms_version ~ '^[a-z0-9][a-z0-9.-]{0,39}$'),
  add column terms_accepted_at timestamptz,
  add constraint profiles_terms_pair check ((terms_version is null) = (terms_accepted_at is null)),
  add constraint profiles_avatar_in_own_folder check (avatar_path is null or starts_with(avatar_path, id::text || '/'));

-- Not in the column-level UPDATE grant: a student cannot rewrite what they accepted.

create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_terms text := nullif(btrim(left(coalesce(new.raw_user_meta_data ->> 'terms_version', ''), 40)), '');
begin
  -- Only full_name and terms_version are read from sign-up metadata. Roles and
  -- every other privilege are never taken from user-supplied metadata.
  if v_terms is not null and v_terms !~ '^[a-z0-9][a-z0-9.-]{0,39}$' then
    v_terms := null;
  end if;

  insert into public.profiles (id, email, full_name, terms_version, terms_accepted_at)
  values (
    new.id,
    new.email,
    nullif(btrim(left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120)), ''),
    v_terms,
    case when v_terms is not null then now() end
  );
  insert into public.user_roles (user_id, role_code) values (new.id, 'student');
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- FAQ items (public help content; managed by administrators in Phase 3)
-- -----------------------------------------------------------------------------
create table public.faq_items (
  id            uuid primary key default gen_random_uuid(),
  category      text check (category is null or length(btrim(category)) between 1 and 60),
  question      text not null check (length(btrim(question)) between 3 and 300),
  answer        text not null check (length(btrim(answer)) between 1 and 5000),
  sort_order    integer not null default 0,
  is_published  boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index faq_items_published_idx on public.faq_items (sort_order) where is_published;
create trigger faq_items_set_updated_at before update on public.faq_items
  for each row execute function private.set_updated_at();
create trigger faq_items_audit after insert or update or delete on public.faq_items
  for each row execute function private.audit_row_change();

-- Platform help (how this software works). Written by Eagle Labs for review by
-- Stars Language School; contains no prices, policies or claims about the school.
insert into public.faq_items (id, category, question, answer, sort_order) values
  ('f0000000-0000-4000-8000-000000000001', 'Using the platform', 'Do I need an account to browse courses?',
   'No. Anyone can browse the course catalog, read course details and open lessons marked as free previews. You need a free account to enroll in courses and follow your learning from your dashboard.', 10),
  ('f0000000-0000-4000-8000-000000000002', 'Using the platform', 'How do I create an account?',
   'Select Register, then enter your full name, your email address and a password of at least 10 characters, and accept the terms. We email you a link to confirm your address. Once it is confirmed, you can sign in.', 20),
  ('f0000000-0000-4000-8000-000000000003', 'Using the platform', 'I did not receive the confirmation email. What should I do?',
   'Check your spam or junk folder first. Confirmation links expire, so you can ask for a new one from the confirmation page or the sign-in page.', 30),
  ('f0000000-0000-4000-8000-000000000004', 'Using the platform', 'I forgot my password. How do I reset it?',
   'Select "Forgot your password?" on the sign-in page and enter your email address. If an account exists for it, we email you a link to choose a new password. The link works once and expires after a short time.', 40),
  ('f0000000-0000-4000-8000-000000000005', 'Courses and membership', 'How does a membership work?',
   'A membership gives you access to the courses included in its plan for the length of the plan. Each plan''s price, length and included courses are listed on the Membership page.', 50),
  ('f0000000-0000-4000-8000-000000000006', 'Courses and membership', 'Where can I see my courses and my membership?',
   'Sign in and open your dashboard. My Courses lists the courses you are enrolled in, and Membership shows your plan, its status and its start and end dates.', 60),
  ('f0000000-0000-4000-8000-000000000007', 'Using the platform', 'Can I change my name, profile picture or password?',
   'Yes. In your dashboard, open Profile settings to update your name and phone number, add a profile picture or change your password.', 70)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Contact messages (written only by the server after validation and rate limiting)
-- -----------------------------------------------------------------------------
create table public.contact_messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles (id) on delete set null,  -- set when the sender was signed in
  name        text not null check (length(btrim(name)) between 1 and 120),
  email       text not null check (length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  subject     text check (subject is null or length(btrim(subject)) between 1 and 200),
  message     text not null check (length(btrim(message)) between 10 and 5000),
  status      text not null default 'new' check (status in ('new', 'read', 'archived')),
  handled_by  uuid references public.profiles (id) on delete set null,
  handled_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index contact_messages_status_idx on public.contact_messages (status, created_at desc);

-- -----------------------------------------------------------------------------
-- Application rate limits (decision T8: PostgreSQL fixed-window counters)
-- -----------------------------------------------------------------------------
create table private.rate_limits (
  bucket        text primary key,  -- "<action>:<sha-256 of the subject>", never raw IPs or emails
  window_start  timestamptz not null,
  hits          integer not null
);

-- Called by the Next.js server with the secret key only. Returns true while the
-- caller is within the limit.
create or replace function public.consume_rate_limit(p_bucket text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v_hits integer;
begin
  if p_bucket !~ '^[a-z_]{2,40}:[A-Za-z0-9_-]{16,128}$'
     or p_limit not between 1 and 100000
     or p_window_seconds not between 1 and 604800 then
    raise exception 'invalid rate limit arguments' using errcode = '22023';
  end if;

  insert into private.rate_limits as r (bucket, window_start, hits)
  values (p_bucket, now(), 1)
  on conflict (bucket) do update set
    hits = case when r.window_start <= now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start <= now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;

  -- opportunistic clean-up of long-expired windows
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '8 days';
  end if;

  return v_hits <= p_limit;
end;
$$;
revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

-- -----------------------------------------------------------------------------
-- Course discovery: search and category filter over PUBLISHED courses.
-- SECURITY INVOKER: Row Level Security of the caller applies.
-- Matching uses strpos (no LIKE wildcards), every word must match.
-- -----------------------------------------------------------------------------
create or replace function public.search_published_courses(p_query text default null, p_category_slug text default null)
returns setof public.courses
language sql stable
set search_path = ''
as $$
  with terms as (
    select term
    from regexp_split_to_table(lower(btrim(left(coalesce(p_query, ''), 100))), '\s+') as term
    where term <> ''
  )
  select c.*
  from public.courses c
  left join public.course_categories cat on cat.id = c.category_id
  left join public.course_categories parent on parent.id = cat.parent_id
  where c.status = 'published'
    and (
          nullif(btrim(p_category_slug), '') is null
       or cat.slug = btrim(p_category_slug)
       or parent.slug = btrim(p_category_slug)
        )
    and not exists (
          select 1 from terms
          where strpos(
                  lower(concat_ws(' ', c.title, c.summary, c.level, cat.name,
                    (select string_agg(i.display_name, ' ')
                       from public.course_instructors ci
                       join public.instructors i on i.id = ci.instructor_id
                      where ci.course_id = c.id))),
                  terms.term) = 0
        )
  order by c.sort_order, c.title;
$$;
revoke all on function public.search_published_courses(text, text) from public;
grant execute on function public.search_published_courses(text, text) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- The signed-in student's access to a list of courses (dashboard, course pages).
-- Answers only for the caller (private.has_course_access reads auth.uid()).
-- -----------------------------------------------------------------------------
create or replace function public.my_course_access(p_course_ids uuid[])
returns table (course_id uuid, has_access boolean)
language sql stable
set search_path = ''
as $$
  select ids.id, private.has_course_access(ids.id)
  from unnest(p_course_ids[1:200]) as ids(id);
$$;
revoke all on function public.my_course_access(uuid[]) from public, anon;
grant execute on function public.my_course_access(uuid[]) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- enroll_in_course: the ONLY way a student creates (or renews) an enrollment.
-- Eligibility is re-checked here, never trusted from the client:
--   * free published course                          -> source 'free'
--   * active membership whose plan includes the course -> source 'subscription'
-- Paid purchases (Phase 4) and administrator grants (Phase 3) use other paths.
-- Errors (message = code): sign_in_required, account_inactive, course_not_found,
-- not_eligible, enrollment_blocked.
-- -----------------------------------------------------------------------------
create or replace function public.enroll_in_course(p_course_id uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_course public.courses%rowtype;
  v_existing public.course_enrollments%rowtype;
  v_subscription_id uuid;
  v_source text;
begin
  if v_uid is null then
    raise exception 'sign_in_required' using errcode = '42501';
  end if;
  if not private.is_active_account() then
    raise exception 'account_inactive' using errcode = '42501';
  end if;

  select * into v_course from public.courses where id = p_course_id and status = 'published';
  if not found then
    raise exception 'course_not_found' using errcode = 'P0002';
  end if;

  if v_course.is_free then
    v_source := 'free';
  else
    select s.id into v_subscription_id
    from public.subscriptions s
    join public.subscription_plans sp on sp.id = s.plan_id
    where s.user_id = v_uid
      and s.status = 'active'
      and s.current_period_start <= now()
      and s.current_period_end > now()
      and (sp.grants_all_courses
           or exists (select 1 from public.plan_courses pc where pc.plan_id = s.plan_id and pc.course_id = p_course_id))
    order by s.current_period_end desc
    limit 1;
    if v_subscription_id is null then
      raise exception 'not_eligible' using errcode = '42501';
    end if;
    v_source := 'subscription';
  end if;

  select * into v_existing
  from public.course_enrollments
  where user_id = v_uid and course_id = p_course_id
  for update;

  if found then
    if v_existing.status in ('suspended', 'revoked') then
      raise exception 'enrollment_blocked' using errcode = '42501';
    end if;
    if private.has_course_access(p_course_id) then
      return jsonb_build_object('enrollment_id', v_existing.id, 'source', v_existing.source,
                                'status', v_existing.status, 'created', false);
    end if;
    -- The enrollment exists but no longer grants access (for example its
    -- membership ended): base it on the entitlement the student has now.
    update public.course_enrollments
       set source = v_source,
           subscription_id = case when v_source = 'subscription' then v_subscription_id end,
           access_expires_at = null
     where id = v_existing.id;
    return jsonb_build_object('enrollment_id', v_existing.id, 'source', v_source,
                              'status', v_existing.status, 'created', false);
  end if;

  insert into public.course_enrollments (user_id, course_id, source, subscription_id)
  values (v_uid, p_course_id, v_source, case when v_source = 'subscription' then v_subscription_id end)
  on conflict (user_id, course_id) do nothing
  returning * into v_existing;

  if not found then
    -- a concurrent request (double click) created it first
    select * into v_existing from public.course_enrollments where user_id = v_uid and course_id = p_course_id;
    return jsonb_build_object('enrollment_id', v_existing.id, 'source', v_existing.source,
                              'status', v_existing.status, 'created', false);
  end if;

  return jsonb_build_object('enrollment_id', v_existing.id, 'source', v_existing.source,
                            'status', v_existing.status, 'created', true);
end;
$$;
revoke all on function public.enroll_in_course(uuid) from public, anon;
grant execute on function public.enroll_in_course(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security for the new tables
-- -----------------------------------------------------------------------------
alter table public.faq_items        enable row level security;
alter table public.contact_messages enable row level security;

grant all on public.faq_items, public.contact_messages to service_role;

grant select on public.faq_items to anon, authenticated;
grant insert, update, delete on public.faq_items to authenticated;
create policy "Anyone reads published FAQ items" on public.faq_items
  for select to anon, authenticated using (is_published);
create policy "Admins read all FAQ items" on public.faq_items
  for select to authenticated using ((select private.is_admin()));
create policy "Admins manage FAQ items" on public.faq_items
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- Visitors and students cannot read or write contact messages through the API;
-- the server inserts them. Administrators read and triage them (Phase 3 inbox).
grant select on public.contact_messages to authenticated;
grant update (status, handled_by, handled_at) on public.contact_messages to authenticated;
create policy "Admins read contact messages" on public.contact_messages
  for select to authenticated using ((select private.is_admin()));
create policy "Admins triage contact messages" on public.contact_messages
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()) and (handled_by is null or handled_by = (select auth.uid())));

-- A member always sees the plan they hold, even after it stops being listed
-- publicly (so the dashboard can name it). Read-only, own subscriptions only.
create policy "Members read the plans they hold" on public.subscription_plans
  for select to authenticated
  using (exists (select 1 from public.subscriptions s
                 where s.plan_id = subscription_plans.id and s.user_id = (select auth.uid())));
create policy "Members read the course list of plans they hold" on public.plan_courses
  for select to authenticated
  using (exists (select 1 from public.subscriptions s
                 where s.plan_id = plan_courses.plan_id and s.user_id = (select auth.uid())));

-- -----------------------------------------------------------------------------
-- Storage: private profile pictures, public course images
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('course-media', 'course-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- avatars/<user id>/<file>: each student manages only their own folder
create policy "Students read their own avatar" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Students upload their own avatar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars'
              and (storage.foldername(name))[1] = (select auth.uid())::text
              and (select private.is_active_account()));
create policy "Students replace their own avatar" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Students delete their own avatar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Admins read all avatars" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (select private.is_admin()));

-- course-media is public to read (course covers, instructor photos); only administrators write
create policy "Admins manage course media" on storage.objects
  for all to authenticated
  using (bucket_id = 'course-media' and (select private.is_admin()))
  with check (bucket_id = 'course-media' and (select private.is_admin()));

-- -----------------------------------------------------------------------------
-- Site content settings. ALL NULL until Stars Language School supplies them;
-- the website then hides the section (or shows a clearly-marked placeholder
-- while site.show_content_placeholders is true, before launch).
-- -----------------------------------------------------------------------------
insert into public.platform_settings (key, value, is_public, description) values
  ('content.home.hero_title', 'null'::jsonb, true, 'Homepage headline (text). Null = neutral default.'),
  ('content.home.hero_subtitle', 'null'::jsonb, true, 'Homepage introduction under the headline (text). Null = neutral default.'),
  ('content.home.introduction', 'null'::jsonb, true, 'About-the-school introduction on the homepage (text, paragraphs separated by blank lines).'),
  ('content.home.why_points', 'null'::jsonb, true, 'Reasons to learn with the school: array of {"title","body"}. Client-supplied only.'),
  ('content.about.introduction', 'null'::jsonb, true, 'About page: school introduction (text).'),
  ('content.about.mission', 'null'::jsonb, true, 'About page: mission (text).'),
  ('content.about.vision', 'null'::jsonb, true, 'About page: vision (text).'),
  ('content.about.philosophy', 'null'::jsonb, true, 'About page: educational philosophy (text).'),
  ('content.about.teaching_approach', 'null'::jsonb, true, 'About page: teaching approach (text).'),
  ('branding.contact_address', 'null'::jsonb, true, 'Public address (text). Null until supplied by the school.'),
  ('branding.contact_hours', 'null'::jsonb, true, 'Opening or support hours (text). Null until supplied by the school.'),
  ('branding.social_links', 'null'::jsonb, true, 'Social media links: array of {"label","url"} (https only).'),
  ('site.show_content_placeholders', 'true'::jsonb, true, 'Show clearly-marked placeholders where school content is still missing. Turn off before launch.')
on conflict (key) do nothing;
