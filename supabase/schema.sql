-- KetikLab cloud sync: the whole database the app needs. Paste it into a fresh Supabase
-- project (Dashboard → SQL Editor → New query → Run); it is safe to run twice.
--
-- src/cloud.ts reads and writes exactly two tables, one row per account each:
--   profiles  (id      = the auth user id, name)   loadProfile / saveName
--   progress  (user_id = the auth user id, data)   loadProgress / saveProgress — data is the
--             whole-progress JSON blob (the SYNCED_KEYS of localStorage)
-- Row level security keeps each signed-in user to their own row; the anon key alone sees nothing.
--
-- The first project (spnvuseebxnacjfmfupm) was paused by the free plan after a week without
-- API traffic on 2026-08-30 and permanently frozen on 2026-11-28, unnoticed until a sign-in
-- failed on 2026-12-11. .github/workflows/keepalive.yml now makes one request a day so that
-- cannot repeat, and fails loudly when the project stops answering.
--
-- The second project (vmfgemksmbcmwipvvyxh, Singapore, created 2026-12-14) is the one
-- src/cloud.ts points at. It started empty: the accounts and cloud copies of the first were
-- gone with it. What this file does not set, and a rebuild repeats in the dashboard:
--   creating the project   "Enable Data API" on; "Grant API access to new tables automatically"
--                          off (the grants at the end of this file are all the app needs);
--                          "Enable RLS on new tables automatically" on
--   Authentication → URL Configuration
--                          Site URL https://ketiklab.com (where a confirmation link lands),
--                          Redirect URLs https://ketiklab.com/ (resetPassword's redirectTo)
--   Authentication → Emails
--                          the built-in mail server delivers only to the addresses of the
--                          organisation's members, 2 messages an hour, until a custom SMTP
--                          server is configured: every other address is refused with
--                          email_address_not_authorized

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null default '',
  updated_at  timestamptz not null default now()
);

create table if not exists public.progress (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.progress enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "own progress" on public.progress;
create policy "own progress" on public.progress
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- updated_at follows every write (the app never reads it; it is there for the dashboard).
-- The search path is pinned, as the Security Advisor asks of every function: now() is pg_catalog's.
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists progress_touch on public.progress;
create trigger progress_touch before update on public.progress
  for each row execute function public.touch_updated_at();

-- Supabase grants these by default for new tables in public; stated so a project with
-- changed defaults still works. The app only ever upserts, so no delete.
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.progress to authenticated;

-- "Enable RLS on new tables automatically" (an option when the project is created) adds
-- public.rls_auto_enable(), a SECURITY DEFINER function behind the ensure_rls event trigger, and
-- like any new function PUBLIC may execute it. It cannot be called outside its trigger and the
-- trigger does not need the grant, so the grant goes: a table created afterwards still came up
-- with row level security on, and the Security Advisor has no warning left (2026-12-14).
-- Nothing to do on a project created without the option.
do $$ begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
