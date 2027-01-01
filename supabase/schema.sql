-- Erika Roblox: per-user VIP server storage.
-- Run this in Supabase Dashboard > SQL Editor.
-- It does not delete table data.

create extension if not exists pgcrypto;

create table if not exists public.servers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  uri text not null,
  source_url text,
  category text,
  note text,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Add optional columns safely if an earlier version of this table already exists.
alter table public.servers add column if not exists source_url text;
alter table public.servers add column if not exists category text;
alter table public.servers add column if not exists note text;
alter table public.servers add column if not exists is_favorite boolean not null default false;
alter table public.servers add column if not exists created_at timestamptz not null default now();
alter table public.servers add column if not exists updated_at timestamptz not null default now();

create index if not exists servers_user_id_idx on public.servers(user_id);
create index if not exists servers_user_created_idx on public.servers(user_id, created_at desc);

alter table public.servers enable row level security;

revoke all on table public.servers from anon;
grant select, insert, update, delete on table public.servers to authenticated;

-- Remove old policies on this dedicated per-user table before applying the strict owner-only rules.
-- This changes access rules only; it does not delete any server rows.
do $$
declare
  existing_policy record;
begin
  for existing_policy in
    select policyname
    from pg_policies
    where schemaname = 'public' and tablename = 'servers'
  loop
    execute format('drop policy if exists %I on public.servers', existing_policy.policyname);
  end loop;
end
$$;

create policy "Users view own servers"
  on public.servers for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert own servers"
  on public.servers for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update own servers"
  on public.servers for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete own servers"
  on public.servers for delete to authenticated
  using ((select auth.uid()) = user_id);
