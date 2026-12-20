-- People: cohorts, roster (who may sign in) and profiles (one per signed-in user).
-- Every permission is enforced here with row-level security, not only in the UI.

create extension if not exists citext with schema extensions;

create type public.user_role as enum ('admin', 'grader', 'member');

-- Keeps updated_at current on every table that has it.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.cohorts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  year int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roster (
  id uuid primary key default gen_random_uuid(),
  email extensions.citext not null unique
    check (email ~* '^[a-z0-9._%+-]+@umich\.edu$'),
  role public.user_role not null default 'member',
  cohort_id uuid references public.cohorts (id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  email extensions.citext not null unique,
  full_name text,
  role public.user_role not null,
  cohort_id uuid references public.cohorts (id) on delete set null,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger cohorts_updated_at before update on public.cohorts
  for each row execute function public.set_updated_at();
create trigger roster_updated_at before update on public.roster
  for each row execute function public.set_updated_at();
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- The signed-in user's role, or null if they have no profile or have been
-- removed from the roster. Every policy goes through this, so taking someone
-- off the roster cuts their access immediately.
create or replace function public.app_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  join public.roster r on r.email = p.email and r.active
  where p.user_id = auth.uid();
$$;

revoke all on function public.app_role() from public, anon;
grant execute on function public.app_role() to authenticated;

-- Called once after Google sign-in. Creates or refreshes the caller's profile
-- from the roster and returns their role, or null if they are not on it.
create or replace function public.claim_profile()
returns public.user_role
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user auth.users%rowtype;
  v_roster public.roster%rowtype;
begin
  select * into v_user from auth.users where id = auth.uid();
  if not found then
    return null;
  end if;

  select * into v_roster
  from public.roster
  where email = v_user.email::extensions.citext and active;
  if not found then
    return null;
  end if;

  insert into public.profiles (user_id, email, full_name, role, cohort_id, avatar_url)
  values (
    v_user.id,
    v_roster.email,
    coalesce(v_user.raw_user_meta_data ->> 'full_name', v_user.raw_user_meta_data ->> 'name'),
    v_roster.role,
    v_roster.cohort_id,
    coalesce(v_user.raw_user_meta_data ->> 'avatar_url', v_user.raw_user_meta_data ->> 'picture')
  )
  on conflict (email) do update set
    user_id = excluded.user_id,
    full_name = excluded.full_name,
    role = excluded.role,
    cohort_id = excluded.cohort_id,
    avatar_url = excluded.avatar_url;

  return v_roster.role;
end;
$$;

revoke all on function public.claim_profile() from public, anon;
grant execute on function public.claim_profile() to authenticated;

-- Changing someone's role or cohort on the roster updates their profile too.
create or replace function public.sync_profile_from_roster()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set role = new.role, cohort_id = new.cohort_id
  where email = new.email;
  return new;
end;
$$;

create trigger roster_sync_profile after update of role, cohort_id on public.roster
  for each row execute function public.sync_profile_from_roster();

-- The roster must always keep at least one active admin, so no one can lock
-- the club out by demoting or removing the last one.
create or replace function public.keep_one_admin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.roster where role = 'admin' and active
  ) then
    raise exception 'The roster must keep at least one active admin.';
  end if;
  return null;
end;
$$;

create constraint trigger roster_keep_one_admin
  after update or delete on public.roster
  deferrable initially deferred
  for each row execute function public.keep_one_admin();

-- Row-level security
alter table public.cohorts enable row level security;
alter table public.roster enable row level security;
alter table public.profiles enable row level security;

create policy "Signed-in roster members can read cohorts"
  on public.cohorts for select to authenticated
  using (public.app_role() is not null);

create policy "Admins manage cohorts"
  on public.cohorts for all to authenticated
  using (public.app_role() = 'admin')
  with check (public.app_role() = 'admin');

create policy "Admins manage the roster"
  on public.roster for all to authenticated
  using (public.app_role() = 'admin')
  with check (public.app_role() = 'admin');

create policy "Users read their own profile"
  on public.profiles for select to authenticated
  using (user_id = auth.uid() and public.app_role() is not null);

create policy "Admins read all profiles"
  on public.profiles for select to authenticated
  using (public.app_role() = 'admin');

-- Profiles are written only by claim_profile() and the roster trigger, so
-- there are no insert, update or delete policies: no one can change their
-- own role.
