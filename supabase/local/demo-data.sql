-- =============================================================================
-- LOCAL DEMO DATA — NEVER LOAD INTO STAGING OR PRODUCTION.
--
-- Loaded only by `bash scripts/local-stack.sh demo` into the throw-away local
-- stack, so the public pages and dashboard can be developed, tested and
-- screenshotted with realistic SHAPES of data. Every record is labelled "Demo"
-- and is not Stars Language School content: the school supplies its real
-- courses, plans, prices and instructors (Phase 1 report §15).
-- =============================================================================

insert into public.course_categories (id, slug, name, description, sort_order) values
  ('d0000000-0000-4000-8000-00000000ca01', 'demo-conversation', 'Demo: Conversation', 'Demo category for local testing.', 10),
  ('d0000000-0000-4000-8000-00000000ca02', 'demo-grammar', 'Demo: Grammar and Writing', 'Demo category for local testing.', 20),
  ('d0000000-0000-4000-8000-00000000ca03', 'demo-foundations', 'Demo: Foundations', 'Demo category for local testing.', 30)
on conflict (id) do nothing;

insert into public.instructors (id, display_name, slug, bio) values
  ('d0000000-0000-4000-8000-0000000001a1', 'Demo Instructor A', 'demo-instructor-a',
   'Sample instructor profile used to test the platform locally. Real instructor profiles are supplied by Stars Language School.'),
  ('d0000000-0000-4000-8000-0000000001a2', 'Demo Instructor B', 'demo-instructor-b',
   'Sample instructor profile used to test the platform locally.')
on conflict (id) do nothing;

insert into public.courses (id, category_id, slug, title, summary, description, level, status, published_at,
                            is_free, purchase_price_minor, purchase_currency, sort_order, is_featured,
                            learning_objectives, estimated_duration_minutes, requirements) values
  ('d0000000-0000-4000-8000-00000000c001', 'd0000000-0000-4000-8000-00000000ca03', 'demo-getting-started',
   'Demo: Getting Started', 'A free demo course for testing enrollment and lessons locally.',
   E'This is sample content used to test the platform. It is not a Stars Language School course.\n\nIt contains a few short text lessons so the course page, the curriculum and the lesson pages can be checked end to end.',
   'Demo level 1', 'published', now(), true, null, null, 10, true,
   array['Find your way around the learning dashboard', 'Open a lesson and read its notes', 'See how progress will be shown'], 45, '{}'),
  ('d0000000-0000-4000-8000-00000000c002', 'd0000000-0000-4000-8000-00000000ca01', 'demo-everyday-conversation',
   'Demo: Everyday Conversation', 'A demo membership course with preview and locked lessons.',
   E'Sample course for local testing. It is included in the demo membership plans, has a free preview lesson and several lessons that only members can open.',
   'Demo level 2', 'published', now(), false, null, null, 20, true,
   array['Sample objective one', 'Sample objective two', 'Sample objective three', 'Sample objective four'], 360,
   array['Sample requirement: complete the demo getting started course', 'Sample requirement: a notebook for practice']),
  ('d0000000-0000-4000-8000-00000000c003', 'd0000000-0000-4000-8000-00000000ca02', 'demo-writing-workshop',
   'Demo: Writing Workshop', 'A demo course that is only in the all-access demo plan.',
   E'Sample course for local testing of plan rules: only the all-access demo plan includes it.',
   'Demo level 3', 'published', now(), false, null, null, 30, true,
   array['Sample objective one', 'Sample objective two'], 240, '{}'),
  ('d0000000-0000-4000-8000-00000000c004', 'd0000000-0000-4000-8000-00000000ca02', 'demo-individual-course',
   'Demo: Individually Sold Course', 'A demo course with an individual price (online purchase arrives in Phase 4).',
   E'Sample course for local testing of a course sold on its own. Online payment is not available yet, so the page explains how to get access instead.',
   null, 'published', now(), false, 50000, 'ETB', 40, false, '{}', null, '{}'),
  ('d0000000-0000-4000-8000-00000000c005', 'd0000000-0000-4000-8000-00000000ca01', 'demo-draft-course',
   'Demo: Draft Course', 'A draft that must never appear on the public site.',
   null, null, 'draft', null, false, null, null, 50, false, '{}', null, '{}')
on conflict (id) do nothing;

insert into public.course_instructors (course_id, instructor_id) values
  ('d0000000-0000-4000-8000-00000000c001', 'd0000000-0000-4000-8000-0000000001a1'),
  ('d0000000-0000-4000-8000-00000000c002', 'd0000000-0000-4000-8000-0000000001a1'),
  ('d0000000-0000-4000-8000-00000000c003', 'd0000000-0000-4000-8000-0000000001a2'),
  ('d0000000-0000-4000-8000-00000000c004', 'd0000000-0000-4000-8000-0000000001a2')
on conflict do nothing;

insert into public.course_modules (id, course_id, title, summary, sort_order) values
  ('d0000000-0000-4000-8000-0000000000e1', 'd0000000-0000-4000-8000-00000000c002', 'Demo module 1', 'Sample module for local testing.', 10),
  ('d0000000-0000-4000-8000-0000000000e2', 'd0000000-0000-4000-8000-00000000c002', 'Demo module 2', 'Sample module for local testing.', 20)
on conflict (id) do nothing;

insert into public.lessons (id, course_id, module_id, slug, title, summary, sort_order, is_preview, status, published_at, duration_seconds) values
  ('d0000000-0000-4000-8000-000000001001', 'd0000000-0000-4000-8000-00000000c001', null, 'welcome', 'Demo lesson: Welcome', 'Sample free lesson.', 10, false, 'published', now(), 300),
  ('d0000000-0000-4000-8000-000000001002', 'd0000000-0000-4000-8000-00000000c001', null, 'your-dashboard', 'Demo lesson: Your dashboard', 'Sample free lesson.', 20, false, 'published', now(), 420),
  ('d0000000-0000-4000-8000-000000002001', 'd0000000-0000-4000-8000-00000000c002', 'd0000000-0000-4000-8000-0000000000e1', 'preview-lesson', 'Demo lesson: Free preview', 'Open to everyone.', 10, true, 'published', now(), 600),
  ('d0000000-0000-4000-8000-000000002002', 'd0000000-0000-4000-8000-00000000c002', 'd0000000-0000-4000-8000-0000000000e1', 'members-lesson-1', 'Demo lesson: Members only 1', 'Only enrolled members can open it.', 20, false, 'published', now(), 900),
  ('d0000000-0000-4000-8000-000000002003', 'd0000000-0000-4000-8000-00000000c002', 'd0000000-0000-4000-8000-0000000000e2', 'members-lesson-2', 'Demo lesson: Members only 2', 'Only enrolled members can open it.', 30, false, 'published', now(), 780),
  ('d0000000-0000-4000-8000-000000002004', 'd0000000-0000-4000-8000-00000000c002', 'd0000000-0000-4000-8000-0000000000e2', 'draft-lesson', 'Demo lesson: Draft', 'Must not appear publicly.', 40, false, 'draft', null, null),
  ('d0000000-0000-4000-8000-000000003001', 'd0000000-0000-4000-8000-00000000c003', null, 'workshop-1', 'Demo lesson: Workshop 1', 'Sample lesson.', 10, false, 'published', now(), 1200)
on conflict (id) do nothing;

insert into public.lesson_contents (lesson_id, body)
select id, E'Demo lesson notes for local testing.\n\nThis paragraph stands in for the lesson text that Stars Language School will publish. Video playback is added in Phase 5.'
from public.lessons where id::text like 'd0000000-%'
on conflict (lesson_id) do nothing;

-- Distinct text for members-only lessons, so tests can prove it never reaches a visitor.
update public.lesson_contents
   set body = E'Members-only demo text for local testing.\n\nOnly students with access to the course can read this.'
 where lesson_id in (select id from public.lessons where slug like 'members-lesson-%' and id::text like 'd0000000-%');

insert into public.subscription_plans (id, code, name, description, price_minor, currency, duration_days, grants_all_courses, sort_order, benefits) values
  ('d0000000-0000-4000-8000-0000000000f1', 'demo-monthly', 'Demo Monthly', 'Demo plan for local testing. Not a real price.', 10000, 'ETB', 30, false, 10,
   array['Demo benefit: selected demo courses', 'Demo benefit: 30 days of access']),
  ('d0000000-0000-4000-8000-0000000000f2', 'demo-all-access', 'Demo All Access', 'Demo plan for local testing. Not a real price.', 25000, 'ETB', 90, true, 20,
   array['Demo benefit: every published course', 'Demo benefit: 90 days of access', 'Demo benefit: new courses as they are published'])
on conflict (id) do nothing;

insert into public.plan_courses (plan_id, course_id) values
  ('d0000000-0000-4000-8000-0000000000f1', 'd0000000-0000-4000-8000-00000000c002')
on conflict do nothing;
