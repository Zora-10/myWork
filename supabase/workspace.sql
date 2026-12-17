-- Run once per project, or reapply to update the RPC.
create table if not exists public.mywork_v1 (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 1,
 payload jsonb not null
);
alter table public.mywork_v1 enable row level security;
revoke all on public.mywork_v1 from public, anon, authenticated;
grant select on public.mywork_v1 to authenticated;
drop policy if exists workspace_owner on public.mywork_v1;
create policy workspace_owner on public.mywork_v1 for select to authenticated using (owner_id=auth.uid());

create or replace function public.mywork_save(expected bigint, snapshot jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare rev bigint; g text;
begin
 if auth.uid() is null or jsonb_typeof(snapshot) is distinct from 'object'
 or snapshot - array['tasks','projects','entries'] <> '{}'::jsonb
 or octet_length(snapshot::text)>2000000 then raise exception 'Invalid workspace'; end if;
 foreach g in array array['tasks','projects','entries'] loop
 if jsonb_typeof(snapshot->g) is distinct from 'array' then raise exception 'Invalid group'; end if;
 if exists(select from jsonb_array_elements(snapshot->g) x
 where x->'private' is distinct from 'false'::jsonb or jsonb_typeof(x->'id') is distinct from 'string')
 or exists(select from jsonb_array_elements(snapshot->g) x group by x->>'id' having count(*)>1)
 then raise exception 'Invalid or private record'; end if;
 end loop;
 if expected=0 then
 insert into public.mywork_v1(owner_id,payload) values(auth.uid(),snapshot)
 on conflict do nothing returning revision into rev;
 else
 update public.mywork_v1 set payload=snapshot, revision=revision+1
 where owner_id=auth.uid() and revision=expected returning revision into rev;
 end if;
 if rev is null then raise exception 'Revision conflict' using errcode='40001'; end if;
 return rev;
end; $$;
revoke all on function public.mywork_save(bigint,jsonb) from public,anon;
grant execute on function public.mywork_save(bigint,jsonb) to authenticated;
