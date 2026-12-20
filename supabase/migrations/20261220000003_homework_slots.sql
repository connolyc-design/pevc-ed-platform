-- Homework 1 to 10, PDF-only submissions, and assignments that need no module.
-- Members handwrite their homework and upload it as a PDF.

-- An assignment can stand on its own (Homework 1, 2, ...) without a module.
alter table public.assignments alter column module_id drop not null;

drop policy "Roster reads published assignments; staff read all" on public.assignments;

create policy "Roster reads published assignments; staff read all"
  on public.assignments for select to authenticated
  using (
    public.app_role() is not null
    and (
      public.is_staff()
      or (
        public.is_published(publish_at)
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

create or replace function public.answer_key_path(p_assignment_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select a.key_file
  from public.assignments a
  left join public.modules m on m.id = a.module_id
  where a.id = p_assignment_id
    and public.app_role() is not null
    and (
      public.is_staff()
      or (
        public.is_published(a.publish_at)
        and (a.module_id is null or public.is_published(m.publish_at))
        and a.due_at <= now()
      )
    );
$$;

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
        left join public.modules m on m.id = a.module_id
        where public.is_published(a.publish_at)
          and (a.module_id is null or public.is_published(m.publish_at))
          and (a.student_file = p_path or (a.key_file = p_path and a.due_at <= now()))
      )
  end;
$$;

-- Homework is handwritten and scanned, so only PDFs are accepted.
update storage.buckets set allowed_mime_types = array['application/pdf'] where id = 'submissions';

-- Homework 1 to 10, due weekly at 11:59 PM Ann Arbor time from Jan 20, 2027
-- (a week after the assumed first session). Homework 1 is open now; the
-- rest stay drafts until an admin sets their publish dates. Admins edit
-- titles, dates, instructions and files on each assignment's page.
insert into public.assignments (title, instructions, due_at, publish_at)
select
  'Homework ' || n,
  'Handwrite your answers, scan or photograph them into one PDF, and upload it here.',
  (timestamp '2027-01-20 23:59' + (n - 1) * interval '7 days') at time zone 'America/Detroit',
  case when n = 1 then now() end
from generate_series(1, 10) as n;
