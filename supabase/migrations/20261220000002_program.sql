-- Program: modules, resources, assignments, submissions and grades, plus two
-- private storage buckets (course materials and homework uploads).
-- Every permission is enforced here with row-level security, not only in the UI.

create type public.resource_type as enum (
  'deck', 'reading', 'guide', 'notes', 'cheatsheet', 'answer_key', 'interviewer_key'
);

-- members: everyone on the roster once the module is published.
-- staff: admins and graders only (third-party guides, keys, drafts).
create type public.resource_visibility as enum ('members', 'staff');

-- True for admins and graders who are still on the roster.
create or replace function public.is_staff()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(public.app_role() in ('admin', 'grader'), false);
$$;

-- A publish date in the past means published; null means draft.
create or replace function public.is_published(publish_at timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select publish_at is not null and publish_at <= now();
$$;

revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

-- Modules ------------------------------------------------------------------

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  position int not null,
  summary text,
  publish_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Resources (decks, readings, notes, guides, cheatsheets, keys) --------------

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  module_id uuid references public.modules (id) on delete set null,
  title text not null,
  description text,
  type public.resource_type not null,
  storage_path text unique,
  file_name text,
  url text check (url is null or url ~ '^https://'),
  visibility public.resource_visibility not null default 'members',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Each resource is either an uploaded file or a link, never both.
  check ((storage_path is null) <> (url is null)),
  -- Keys that live in the library are staff-only; homework keys unlock
  -- through assignments.key_file instead.
  check (type not in ('answer_key', 'interviewer_key') or visibility = 'staff')
);

create index resources_module_id_idx on public.resources (module_id);

-- Assignments ----------------------------------------------------------------

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules (id) on delete restrict,
  title text not null,
  instructions text not null default '',
  due_at timestamptz not null,
  publish_at timestamptz,
  -- [{ "criterion": "Accretion/dilution math", "points": 5 }, ...]
  rubric jsonb not null default '[]'::jsonb check (jsonb_typeof(rubric) = 'array'),
  student_file text,
  student_file_name text,
  key_file text,
  key_file_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index assignments_module_id_idx on public.assignments (module_id);

-- Submissions ----------------------------------------------------------------

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  submitted_at timestamptz not null default now(),
  -- One resubmission is allowed, so a member has version 1 and at most 2.
  version int not null check (version between 1 and 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assignment_id, user_id, version)
);

create index submissions_user_id_idx on public.submissions (user_id);

-- Grades ---------------------------------------------------------------------

create table public.grades (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references public.submissions (id) on delete cascade,
  grader_id uuid not null default auth.uid() references auth.users (id),
  score numeric not null check (score >= 0),
  -- One number per rubric criterion, in rubric order.
  rubric_scores jsonb not null default '[]'::jsonb check (jsonb_typeof(rubric_scores) = 'array'),
  comments text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger modules_updated_at before update on public.modules
  for each row execute function public.set_updated_at();
create trigger resources_updated_at before update on public.resources
  for each row execute function public.set_updated_at();
create trigger assignments_updated_at before update on public.assignments
  for each row execute function public.set_updated_at();
create trigger submissions_updated_at before update on public.submissions
  for each row execute function public.set_updated_at();
create trigger grades_updated_at before update on public.grades
  for each row execute function public.set_updated_at();

-- Submission rules: the server sets the version and time, the file must sit
-- in the member's own folder, and nothing is accepted after the due date
-- (the answer key unlocks then). Runs as the member, so an assignment they
-- cannot see is treated as closed.
create or replace function public.prepare_submission()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_due timestamptz;
  v_count int;
begin
  select a.due_at into v_due from public.assignments a where a.id = new.assignment_id;
  if v_due is null then
    raise exception 'This assignment is not open.';
  end if;
  if v_due <= now() then
    raise exception 'The due date has passed, so submissions are closed.';
  end if;
  if new.storage_path not like new.assignment_id::text || '/' || new.user_id::text || '/%' then
    raise exception 'The file must be uploaded to your own folder.';
  end if;

  select count(*) into v_count
  from public.submissions s
  where s.assignment_id = new.assignment_id and s.user_id = new.user_id;
  if v_count >= 2 then
    raise exception 'You have already used your one resubmission.';
  end if;

  new.version := v_count + 1;
  new.submitted_at := now();
  return new;
end;
$$;

create trigger submissions_prepare before insert on public.submissions
  for each row execute function public.prepare_submission();

-- A grade is always credited to whoever saved it last.
create or replace function public.stamp_grader()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.grader_id := auth.uid();
  return new;
end;
$$;

create trigger grades_stamp_grader before insert or update on public.grades
  for each row execute function public.stamp_grader();

-- The answer key's storage path, only for staff or once the due date has
-- passed on an assignment the caller can see. Members cannot read the
-- key_file column directly (see the column grants below).
create or replace function public.answer_key_path(p_assignment_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select a.key_file
  from public.assignments a
  join public.modules m on m.id = a.module_id
  where a.id = p_assignment_id
    and public.app_role() is not null
    and (
      public.is_staff()
      or (public.is_published(a.publish_at) and public.is_published(m.publish_at) and a.due_at <= now())
    );
$$;

revoke all on function public.answer_key_path(uuid) from public, anon;
grant execute on function public.answer_key_path(uuid) to authenticated;

-- Row-level security -----------------------------------------------------------

alter table public.modules enable row level security;
alter table public.resources enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.grades enable row level security;

create policy "Roster reads published modules; staff read all"
  on public.modules for select to authenticated
  using (public.app_role() is not null and (public.is_staff() or public.is_published(publish_at)));

create policy "Admins manage modules"
  on public.modules for all to authenticated
  using (public.app_role() = 'admin')
  with check (public.app_role() = 'admin');

create policy "Roster reads member resources in published modules; staff read all"
  on public.resources for select to authenticated
  using (
    public.app_role() is not null
    and (
      public.is_staff()
      or (
        visibility = 'members'
        and (
          module_id is null
          or exists (
            select 1 from public.modules m
            where m.id = module_id and public.is_published(m.publish_at)
          )
        )
      )
    )
  );

create policy "Admins manage resources"
  on public.resources for all to authenticated
  using (public.app_role() = 'admin')
  with check (public.app_role() = 'admin');

create policy "Roster reads published assignments; staff read all"
  on public.assignments for select to authenticated
  using (
    public.app_role() is not null
    and (
      public.is_staff()
      or (
        public.is_published(publish_at)
        and exists (
          select 1 from public.modules m
          where m.id = module_id and public.is_published(m.publish_at)
        )
      )
    )
  );

create policy "Admins manage assignments"
  on public.assignments for all to authenticated
  using (public.app_role() = 'admin')
  with check (public.app_role() = 'admin');

-- The key's storage path is hidden from every signed-in user at the column
-- level; answer_key_path() hands it out when the rules allow.
revoke select on public.assignments from anon, authenticated;
grant select (
  id, module_id, title, instructions, due_at, publish_at, rubric,
  student_file, student_file_name, key_file_name, created_at, updated_at
) on public.assignments to authenticated;

create policy "Members read their own submissions; staff read all"
  on public.submissions for select to authenticated
  using (
    public.app_role() is not null
    and (user_id = auth.uid() or public.is_staff())
  );

create policy "Members submit their own work"
  on public.submissions for insert to authenticated
  with check (public.app_role() = 'member' and user_id = auth.uid());

-- No update or delete policies: a submission, once made, stays as it is.

create policy "Members read grades on their own work; staff read all"
  on public.grades for select to authenticated
  using (
    public.app_role() is not null
    and (
      public.is_staff()
      or exists (
        select 1 from public.submissions s
        where s.id = submission_id and s.user_id = auth.uid()
      )
    )
  );

create policy "Staff grade"
  on public.grades for insert to authenticated
  with check (public.is_staff());

create policy "Staff update grades"
  on public.grades for update to authenticated
  using (public.is_staff())
  with check (public.is_staff());

create policy "Admins delete grades"
  on public.grades for delete to authenticated
  using (public.app_role() = 'admin');

-- Graders need members' names to grade their work.
create policy "Graders read all profiles"
  on public.profiles for select to authenticated
  using (public.app_role() = 'grader');

-- Storage ----------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('materials', 'materials', false, 52428800, null),
  ('submissions', 'submissions', false, 26214400, array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'application/vnd.ms-excel.sheet.macroEnabled.12',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword'
  ]);

-- Whether the caller may download a file from the materials bucket: staff
-- always; members only for files behind a resource or assignment they can
-- see, and for an answer key only after its due date.
create or replace function public.can_read_material(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when public.app_role() is null then false
    when public.is_staff() then true
    else
      exists (
        select 1
        from public.resources r
        left join public.modules m on m.id = r.module_id
        where r.storage_path = p_path
          and r.visibility = 'members'
          and (r.module_id is null or public.is_published(m.publish_at))
      )
      or exists (
        select 1
        from public.assignments a
        join public.modules m on m.id = a.module_id
        where public.is_published(a.publish_at)
          and public.is_published(m.publish_at)
          and (a.student_file = p_path or (a.key_file = p_path and a.due_at <= now()))
      )
  end;
$$;

revoke all on function public.can_read_material(text) from public, anon;
grant execute on function public.can_read_material(text) to authenticated;

create policy "Materials: read when allowed"
  on storage.objects for select to authenticated
  using (bucket_id = 'materials' and public.can_read_material(name));

create policy "Materials: admins upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and public.app_role() = 'admin');

create policy "Materials: admins update"
  on storage.objects for update to authenticated
  using (bucket_id = 'materials' and public.app_role() = 'admin');

create policy "Materials: admins delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and public.app_role() = 'admin');

-- Homework files live at <assignment id>/<user id>/<file>.
create policy "Submissions: members upload to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'submissions'
    and public.app_role() = 'member'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "Submissions: owners and staff read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'submissions'
    and public.app_role() is not null
    and ((storage.foldername(name))[2] = auth.uid()::text or public.is_staff())
  );

-- The curriculum's modules, in teaching order. They start as drafts; an
-- admin sets each publish date on the Curriculum page.
insert into public.modules (slug, title, position, summary) values
  ('accounting', 'Accounting', 1, 'The three statements, how they link, and how changes flow through them.'),
  ('ev-equity-value', 'EV & Equity Value', 2, 'Enterprise value, equity value, the bridge between them and which multiples go with each.'),
  ('valuation', 'Valuation', 3, 'Comparable companies, precedent transactions and how the methods fit together.'),
  ('dcf', 'DCF', 4, 'Free cash flow, WACC, terminal value and the full discounted cash flow.'),
  ('ma', 'M&A', 5, 'Deal structure, accretion and dilution, purchase price allocation and synergies.'),
  ('lbo', 'LBO', 6, 'Leveraged buyout mechanics, debt schedules, returns and what makes a good LBO candidate.'),
  ('restructuring', 'Restructuring', 7, 'Distressed situations, the capital structure in bankruptcy and recovery analysis.'),
  ('behaviorals', 'Behaviorals and fit', 8, 'Your story, why banking and why the firm, and how to answer behavioral questions.');
