-- Draft cloud schema; run only in your own Supabase project after review.
create table if not exists public.workspace_records (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 record_id text not null,
 kind text not null check (kind in ('task','project')),
 payload jsonb not null check (jsonb_typeof(payload)='object' and not (payload @> '{"private":true}')),
 revision bigint not null default 1,
 deleted boolean not null default false,
 updated_at timestamptz not null default now(),
 primary key(owner_id,kind,record_id)
);
alter table public.workspace_records enable row level security;
create policy own_read on public.workspace_records for select to authenticated using (owner_id=auth.uid());
create policy own_insert on public.workspace_records for insert to authenticated with check (owner_id=auth.uid());
create policy own_update on public.workspace_records for update to authenticated using (owner_id=auth.uid()) with check (owner_id=auth.uid());
-- No hard-delete policy; use tombstones. Revision checks and sync client still required.
