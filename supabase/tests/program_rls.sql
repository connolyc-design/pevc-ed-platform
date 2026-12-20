-- Permission tests for modules, resources, homework and the storage buckets.
-- Run with `npm run test:db` against a freshly reset local database. Every
-- check raises an exception on failure; everything runs in a rolled-back
-- transaction.
begin;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'admin.test@umich.edu', '{"full_name":"Test Admin"}', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'avery.member@umich.edu', '{"name":"Avery Member"}', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'jordan.member@umich.edu', '{"name":"Jordan Member"}', 'authenticated', 'authenticated'),
  ('55555555-5555-5555-5555-555555555555', 'grader.test@umich.edu', '{"name":"Test Grader"}', 'authenticated', 'authenticated');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.expect(ok boolean, what text) returns void language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if;
  raise notice 'ok: %', what;
end $$;

-- Raises unless the statement fails.
create function pg_temp.expect_error(stmt text, what text) returns void language plpgsql as $$
begin
  execute stmt;
  raise exception 'FAILED: %', what;
exception when others then
  if sqlerrm like 'FAILED:%' then raise; end if;
  raise notice 'ok: % (%)', what, sqlerrm;
end $$;

-- Fixtures, written as the database owner. Start from drafts with no
-- resources, whatever the dev seed added.
delete from public.resources;
delete from public.assignments;
update public.modules set publish_at = null;
update public.modules set publish_at = now() - interval '1 day' where slug = 'accounting';
update public.modules set publish_at = now() + interval '7 days' where slug = 'dcf';

insert into public.resources (id, module_id, title, type, storage_path, visibility) values
  ('a0000000-0000-0000-0000-000000000001', (select id from public.modules where slug = 'accounting'), 'Accounting deck', 'deck', 'resources/acc-deck.pdf', 'members'),
  ('a0000000-0000-0000-0000-000000000002', (select id from public.modules where slug = 'accounting'), 'Licensed guide', 'guide', 'resources/guide.pdf', 'staff'),
  ('a0000000-0000-0000-0000-000000000003', (select id from public.modules where slug = 'dcf'), 'DCF deck', 'deck', 'resources/dcf-deck.pdf', 'members');

insert into public.assignments (id, module_id, title, due_at, publish_at, rubric, student_file, key_file) values
  -- Open: due in a week.
  ('b0000000-0000-0000-0000-000000000001', (select id from public.modules where slug = 'accounting'), 'Open homework',
   now() + interval '7 days', now() - interval '1 day', '[{"criterion":"Math","points":5}]', 'assignments/open/student.pdf', 'assignments/open/key.pdf'),
  -- Closed: due yesterday.
  ('b0000000-0000-0000-0000-000000000002', (select id from public.modules where slug = 'accounting'), 'Past homework',
   now() - interval '1 day', now() - interval '8 days', '[]', null, 'assignments/past/key.pdf'),
  -- Draft: not published yet.
  ('b0000000-0000-0000-0000-000000000003', (select id from public.modules where slug = 'accounting'), 'Draft homework',
   now() + interval '14 days', null, '[]', null, null),
  -- In a module that is not published yet.
  ('b0000000-0000-0000-0000-000000000004', (select id from public.modules where slug = 'dcf'), 'DCF homework',
   now() + interval '14 days', now() - interval '1 day', '[]', null, null),
  -- Standalone (no module), published, key unlocked.
  ('b0000000-0000-0000-0000-000000000005', null, 'Homework 1',
   now() - interval '1 hour', now() - interval '1 day', '[]', 'assignments/hw1/student.pdf', 'assignments/hw1/key.pdf');

set local role authenticated;

select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select public.claim_profile();
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select public.claim_profile();
select pg_temp.act_as('55555555-5555-5555-5555-555555555555');
select public.claim_profile();

-- Members see published content only ------------------------------------------
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select pg_temp.expect(public.claim_profile() = 'member', 'avery claims member profile');
select pg_temp.expect((select count(*) from public.modules) = 1, 'member sees only published modules');
select pg_temp.expect((select array_agg(title order by title) from public.resources) = array['Accounting deck'],
  'member sees member resources in published modules only');
select pg_temp.expect((select count(*) from public.assignments) = 3, 'member sees published assignments in published modules and standalone ones');
select pg_temp.expect(public.answer_key_path('b0000000-0000-0000-0000-000000000005') = 'assignments/hw1/key.pdf', 'standalone homework key unlocks after the due date');
select pg_temp.expect(public.can_read_material('assignments/hw1/student.pdf'), 'member can download a standalone homework file');
select pg_temp.expect_error('select key_file from public.assignments', 'member cannot read the key_file column');
select pg_temp.expect(public.answer_key_path('b0000000-0000-0000-0000-000000000001') is null, 'key stays locked before the due date');
select pg_temp.expect(public.answer_key_path('b0000000-0000-0000-0000-000000000002') = 'assignments/past/key.pdf', 'key unlocks after the due date');
select pg_temp.expect(not public.can_read_material('assignments/open/key.pdf'), 'member cannot download a locked key');
select pg_temp.expect(public.can_read_material('assignments/past/key.pdf'), 'member can download an unlocked key');
select pg_temp.expect(public.can_read_material('assignments/open/student.pdf'), 'member can download the student version');
select pg_temp.expect(public.can_read_material('resources/acc-deck.pdf'), 'member can download a published deck');
select pg_temp.expect(not public.can_read_material('resources/guide.pdf'), 'member cannot download a staff-only guide');
select pg_temp.expect(not public.can_read_material('resources/dcf-deck.pdf'), 'member cannot download a deck in an unpublished module');
select pg_temp.expect_error($$insert into public.modules (slug, title, position) values ('x', 'X', 9)$$, 'member cannot add a module');
with u as (update public.modules set publish_at = now() returning 1)
select pg_temp.expect((select count(*) from u) = 0, 'member cannot publish a module');

-- Submissions: two versions at most, own folder, before the due date ----------
insert into public.submissions (assignment_id, storage_path, file_name)
values ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001/22222222-2222-2222-2222-222222222222/v1.pdf', 'v1.pdf');
select pg_temp.expect((select version from public.submissions where file_name = 'v1.pdf') = 1, 'first submission is version 1');
insert into public.submissions (assignment_id, storage_path, file_name, version)
values ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001/22222222-2222-2222-2222-222222222222/v2.pdf', 'v2.pdf', 1);
select pg_temp.expect((select version from public.submissions where file_name = 'v2.pdf') = 2, 'resubmission is version 2, whatever the client sends');
select pg_temp.expect_error($$insert into public.submissions (assignment_id, storage_path, file_name)
  values ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001/22222222-2222-2222-2222-222222222222/v3.pdf', 'v3.pdf')$$,
  'a second resubmission is refused');
select pg_temp.expect_error($$insert into public.submissions (assignment_id, storage_path, file_name)
  values ('b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002/22222222-2222-2222-2222-222222222222/late.pdf', 'late.pdf')$$,
  'submissions after the due date are refused');
select pg_temp.expect_error($$insert into public.submissions (assignment_id, storage_path, file_name)
  values ('b0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000003/22222222-2222-2222-2222-222222222222/x.pdf', 'x.pdf')$$,
  'submissions to a draft assignment are refused');
select pg_temp.expect_error($$insert into public.submissions (assignment_id, user_id, storage_path, file_name)
  values ('b0000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'b0000000-0000-0000-0000-000000000001/44444444-4444-4444-4444-444444444444/x.pdf', 'x.pdf')$$,
  'a member cannot submit as someone else');
with u as (update public.submissions set file_name = 'changed' returning 1)
select pg_temp.expect((select count(*) from u) = 0, 'a submission cannot be changed');

-- Storage: members upload only into their own folder.
insert into storage.objects (bucket_id, name) values
  ('submissions', 'b0000000-0000-0000-0000-000000000001/22222222-2222-2222-2222-222222222222/upload.pdf');
select pg_temp.expect(true, 'member uploads into own folder');
select pg_temp.expect_error($$insert into storage.objects (bucket_id, name) values
  ('submissions', 'b0000000-0000-0000-0000-000000000001/44444444-4444-4444-4444-444444444444/upload.pdf')$$,
  'member cannot upload into another member''s folder');
select pg_temp.expect_error($$insert into storage.objects (bucket_id, name) values ('materials', 'resources/sneaky.pdf')$$,
  'member cannot upload course materials');

-- Other members see none of it ----------------------------------------------------
select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select pg_temp.expect((select count(*) from public.submissions) = 0, 'member cannot see another member''s submissions');
select pg_temp.expect((select count(*) from storage.objects where bucket_id = 'submissions') = 0,
  'member cannot see another member''s uploaded files');

-- Graders see and grade everything, but cannot submit or edit content ------------
select pg_temp.act_as('55555555-5555-5555-5555-555555555555');
select pg_temp.expect((select count(*) from public.modules) = 8, 'grader sees draft modules too');
select pg_temp.expect((select count(*) from public.resources) = 3, 'grader sees staff-only resources');
select pg_temp.expect(public.answer_key_path('b0000000-0000-0000-0000-000000000001') = 'assignments/open/key.pdf', 'grader sees the key before the due date');
select pg_temp.expect((select count(*) from public.submissions) = 2, 'grader sees all submissions');
select pg_temp.expect((select count(*) from public.profiles where email = 'avery.member@umich.edu') = 1, 'grader sees member names');
select pg_temp.expect_error($$insert into public.submissions (assignment_id, storage_path, file_name)
  values ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001/55555555-5555-5555-5555-555555555555/x.pdf', 'x.pdf')$$,
  'grader cannot submit homework');
with u as (update public.assignments set title = 'changed' returning 1)
select pg_temp.expect((select count(*) from u) = 0, 'grader cannot edit assignments');

insert into public.grades (submission_id, score, rubric_scores, comments, grader_id)
select id, 4, '[4]', 'Check the tax line.', '11111111-1111-1111-1111-111111111111'
from public.submissions where version = 2;
select pg_temp.expect((select grader_id from public.grades) = '55555555-5555-5555-5555-555555555555', 'grade is credited to the real grader');

-- The member sees their grade; others do not -------------------------------------
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select pg_temp.expect((select score from public.grades) = 4, 'member sees own grade');
select pg_temp.expect_error($$insert into public.grades (submission_id, score)
  select id, 100 from public.submissions where version = 1$$, 'member cannot grade');
with u as (update public.grades set score = 100 returning 1)
select pg_temp.expect((select count(*) from u) = 0, 'member cannot change own grade');

select pg_temp.act_as('44444444-4444-4444-4444-444444444444');
select pg_temp.expect((select count(*) from public.grades) = 0, 'member cannot see another member''s grade');

-- Admins manage content -------------------------------------------------------------
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
update public.modules set publish_at = now() where slug = 'ma';
select pg_temp.expect((select public.is_published(publish_at) from public.modules where slug = 'ma'), 'admin publishes a module');
select pg_temp.expect(public.can_read_material('resources/guide.pdf'), 'admin can download staff-only files');
select pg_temp.expect_error($$insert into public.resources (title, type, url, visibility) values ('Key', 'answer_key', 'https://example.com', 'members')$$,
  'library answer keys must be staff-only');

-- Removing someone from the roster cuts their access ------------------------------
update public.roster set active = false where email = 'avery.member@umich.edu';
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select pg_temp.expect((select count(*) from public.modules) = 0, 'removed member sees no modules');
select pg_temp.expect((select count(*) from public.submissions) = 0, 'removed member sees no submissions');
select pg_temp.expect(not public.can_read_material('resources/acc-deck.pdf'), 'removed member cannot download files');

rollback;
