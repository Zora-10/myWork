-- Run in a new Supabase project. Explicit snapshot sync, not automatic merge.
create table if not exists public.mywork_sync (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 1,
 payload jsonb not null check (jsonb_typeof(payload)='array')
);
alter table public.mywork_sync enable row level security;
create policy read_own_snapshot on public.mywork_sync for select to authenticated using (owner_id=auth.uid());
revoke all on public.mywork_sync from anon, authenticated;
grant select on public.mywork_sync to authenticated;
create or replace function public.mywork_replace(expected_revision bigint,new_payload jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare next_revision bigint;
begin
 if auth.uid() is null or jsonb_typeof(new_payload) is distinct from 'array' or pg_column_size(new_payload)>1000000 then raise exception 'Invalid payload'; end if;
 if exists(select 1 from jsonb_array_elements(new_payload) x where x->'private' is distinct from 'false'::jsonb or x->>'project' is distinct from '') then raise exception 'Confidential or linked records not allowed'; end if;
 if expected_revision=0 then
 insert into public.mywork_sync(owner_id,payload) values(auth.uid(),new_payload) on conflict do nothing returning revision into next_revision;
 else
 update public.mywork_sync set payload=new_payload,revision=revision+1 where owner_id=auth.uid() and revision=expected_revision returning revision into next_revision;
 end if;
 if next_revision is null then raise exception 'Revision conflict: download again'; end if;
 return next_revision;
end; $$;
revoke all on function public.mywork_replace(bigint,jsonb) from public;
grant execute on function public.mywork_replace(bigint,jsonb) to authenticated;
