-- Permission tests for the people tables. Run with `npm run test:db` against
-- a freshly reset local database (`npx supabase db reset`). Every check
-- raises an exception on failure; everything runs in a rolled-back transaction.
begin;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'admin.test@umich.edu', '{"full_name":"Test Admin"}', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'avery.member@umich.edu', '{"name":"Avery Member"}', 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'stranger@umich.edu', '{}', 'authenticated', 'authenticated');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

create function pg_temp.expect(ok boolean, what text) returns void language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if;
  raise notice 'ok: %', what;
end $$;

set local role authenticated;

-- Someone not on the roster gets no profile and sees nothing.
select pg_temp.act_as('33333333-3333-3333-3333-333333333333');
select pg_temp.expect(public.claim_profile() is null, 'non-roster user is refused');
select pg_temp.expect((select count(*) from public.profiles) = 0, 'non-roster user sees no profiles');
select pg_temp.expect((select count(*) from public.cohorts) = 0, 'non-roster user sees no cohorts');

-- Roster members get a profile with their roster role.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select pg_temp.expect(public.claim_profile() = 'member', 'member claims profile as member');
select pg_temp.expect((select full_name from public.profiles) = 'Avery Member', 'name comes from Google');
select pg_temp.expect((select count(*) from public.roster) = 0, 'member cannot read roster');
select pg_temp.expect((select count(*) from public.profiles) = 1, 'member sees only own profile');

-- Members cannot promote themselves.
with u as (update public.profiles set role = 'admin' returning 1)
select pg_temp.expect((select count(*) from u) = 0, 'member cannot change own role');
do $$ begin
  insert into public.roster (email, role) values ('sneaky@umich.edu', 'admin');
  raise exception 'FAILED: member inserted into roster';
exception when insufficient_privilege then raise notice 'ok: member cannot add to roster';
end $$;

-- Admins manage the roster, and role changes reach the profile.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select pg_temp.expect(public.claim_profile() = 'admin', 'admin claims profile as admin');
select pg_temp.expect((select count(*) from public.roster) = 5, 'admin reads whole roster');
select pg_temp.expect((select count(*) from public.profiles) = 2, 'admin reads all profiles');
update public.roster set role = 'grader' where email = 'avery.member@umich.edu';
select pg_temp.expect((select role from public.profiles where email = 'avery.member@umich.edu') = 'grader', 'role change syncs to profile');

do $$ begin
  insert into public.roster (email) values ('someone@gmail.com');
  raise exception 'FAILED: non-umich email accepted';
exception when check_violation then raise notice 'ok: only umich.edu emails allowed';
end $$;

-- Removing someone from the roster cuts their access at once.
update public.roster set active = false where email = 'avery.member@umich.edu';
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select pg_temp.expect(public.app_role() is null, 'removed member loses access');
select pg_temp.expect((select count(*) from public.profiles) = 0, 'removed member sees nothing');

-- The last admin cannot be demoted.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
do $$ begin
  update public.roster set role = 'member' where email = 'admin.test@umich.edu';
  set constraints all immediate;
  raise exception 'FAILED: last admin demoted';
exception when raise_exception then
  if sqlerrm like 'FAILED%' then raise; end if;
  raise notice 'ok: last admin cannot be demoted';
end $$;

rollback;
