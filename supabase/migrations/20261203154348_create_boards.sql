-- One private board per person. Teams can be added later (a team_id column and
-- membership policies) without moving any rows.
create table public.boards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null,
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Users can call the Data API directly, so limits live here and not only in the app.
  constraint boards_data_is_object check (jsonb_typeof(data) = 'object'),
  constraint boards_data_size check (octet_length(data::text) <= 6000000)
);

-- Also the index for the foreign key and the policies below. Drop when people get several boards.
create unique index boards_one_per_owner on public.boards (owner_id);

alter table public.boards enable row level security;

revoke all on public.boards from anon, authenticated;
grant select, delete on public.boards to authenticated;
-- Column grants: nobody can choose or change an owner.
grant insert (data) on public.boards to authenticated;
grant update (data, revision, updated_at) on public.boards to authenticated;

create policy "Read own board" on public.boards for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Create own board" on public.boards for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Change own board" on public.boards for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Delete own board" on public.boards for delete to authenticated
  using ((select auth.uid()) = owner_id);
