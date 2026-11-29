-- Quotations saved online too, and the admin page's view of one shop (founder 2026-11-29).
-- Applied to project fabriq.

alter table public.records drop constraint if exists records_kind_check;
alter table public.records add constraint records_kind_check check (kind in ('project', 'system', 'profile', 'pref', 'quote'));

-- One shop's jobs and quotations (and its quotation rates), for the app's admin page only.
create or replace function public.admin_shop_records(p_shop uuid)
returns table (kind text, id text, data jsonb, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'not allowed'; end if;
  return query
    select r.kind, r.id, r.data, r.updated_at from records r
    where r.shop_id = p_shop and r.deleted_at is null
      and (r.kind in ('project', 'quote') or (r.kind = 'pref' and r.id = 'fabriq.quote.defaults.v1'))
    order by r.updated_at desc;
end $$;
revoke all on function public.admin_shop_records(uuid) from public;
grant execute on function public.admin_shop_records(uuid) to anon, authenticated;

-- the list also counts quotations
drop function if exists public.admin_shops();
create or replace function public.admin_shops()
returns table (shop_id uuid, name text, mobile text, address text, city text, created_at timestamptz,
               members bigint, jobs bigint, systems bigint, quotes bigint, last_active timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'not allowed'; end if;
  return query
    select s.id, s.name, s.mobile, s.address, s.city, s.created_at,
      (select count(*) from shop_members m where m.shop_id = s.id),
      (select count(*) from records r where r.shop_id = s.id and r.kind = 'project' and r.deleted_at is null),
      (select count(*) from records r where r.shop_id = s.id and r.kind = 'system' and r.deleted_at is null),
      (select count(*) from records r where r.shop_id = s.id and r.kind = 'quote' and r.id not like 'job.%' and r.deleted_at is null),
      (select max(r.synced_at) from records r where r.shop_id = s.id)
    from shops s order by s.created_at desc;
end $$;
revoke all on function public.admin_shops() from public;
grant execute on function public.admin_shops() to anon, authenticated;
