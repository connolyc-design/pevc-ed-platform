-- Checks the Homework 1 to 10 slots and the PDF-only bucket rule.
begin;
create function pg_temp.expect(ok boolean, what text) returns void language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if;
  raise notice 'ok: %', what;
end $$;
select pg_temp.expect((select count(*) from public.assignments where title ~ '^Homework ([1-9]|10)$') = 10, 'Homework 1 to 10 exist');
select pg_temp.expect((select public.is_published(publish_at) from public.assignments where title = 'Homework 1'), 'Homework 1 is open');
select pg_temp.expect((select count(*) from public.assignments where title ~ '^Homework' and publish_at is null) = 9, 'Homework 2 to 10 are drafts');
select pg_temp.expect((select to_char(due_at at time zone 'America/Detroit', 'YYYY-MM-DD HH24:MI') from public.assignments where title = 'Homework 1') = '2027-01-20 23:59', 'Homework 1 is due Jan 20 at 11:59 PM');
select pg_temp.expect((select allowed_mime_types from storage.buckets where id = 'submissions') = array['application/pdf'], 'homework uploads are PDF only');
rollback;
