-- Development seed data. Fake people only: never put real member data here.
insert into public.cohorts (id, name, year) values
  ('00000000-0000-0000-0000-000000002030', 'Class of 2030', 2030);

insert into public.roster (email, role, cohort_id) values
  ('admin.test@umich.edu',   'admin',  null),
  ('grader.test@umich.edu',  'grader', null),
  ('avery.member@umich.edu', 'member', '00000000-0000-0000-0000-000000002030'),
  ('jordan.member@umich.edu','member', '00000000-0000-0000-0000-000000002030'),
  ('riley.member@umich.edu', 'member', '00000000-0000-0000-0000-000000002030');

-- Curriculum sample: Accounting is published so members see something.
update public.modules set publish_at = now() - interval '1 day' where slug = 'accounting';

insert into public.resources (module_id, title, description, type, url, visibility) values
  ((select id from public.modules where slug = 'accounting'), 'Three-statement walkthrough (sample link)',
   'Placeholder until the real deck is imported.', 'reading', 'https://example.com/three-statements', 'members');
