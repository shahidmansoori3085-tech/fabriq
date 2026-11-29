-- Admin list and "delete my data" (founder 2026-11-29). Applied to project fabriq.

-- The verified mobile number of the person asking (from our Firebase project only), 10 digits.
create or replace function public.my_phone() returns text
language sql stable set search_path = public as $$
  select case when public.me() is not null
    then nullif(regexp_replace(coalesce(auth.jwt()->>'phone_number', ''), '^\+91', ''), '') end;
$$;
grant execute on function public.my_phone() to anon, authenticated;

-- Who may open the admin list: mobile numbers, added by hand in the database only
-- (insert into app_admins (phone) values ('98765xxxxx');).
create table if not exists public.app_admins (
  phone text primary key,
  added_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;

create or replace function public.is_app_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_admins where phone = public.my_phone());
$$;
grant execute on function public.is_app_admin() to anon, authenticated;

-- Every shop with its people and activity, for the app's admin page only.
create or replace function public.admin_shops()
returns table (shop_id uuid, name text, mobile text, address text, city text, created_at timestamptz,
               members bigint, jobs bigint, systems bigint, last_active timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'not allowed'; end if;
  return query
    select s.id, s.name, s.mobile, s.address, s.city, s.created_at,
      (select count(*) from shop_members m where m.shop_id = s.id),
      (select count(*) from records r where r.shop_id = s.id and r.kind = 'project' and r.deleted_at is null),
      (select count(*) from records r where r.shop_id = s.id and r.kind = 'system' and r.deleted_at is null),
      (select max(r.synced_at) from records r where r.shop_id = s.id)
    from shops s order by s.created_at desc;
end $$;
revoke all on function public.admin_shops() from public;
grant execute on function public.admin_shops() to anon, authenticated;

-- "Delete my data": the caller leaves their shop; a shop with nobody left is deleted
-- with everything in it (records go with it).
create or replace function public.delete_my_data() returns void
language plpgsql security definer set search_path = public as $$
declare s uuid;
begin
  if public.me() is null then raise exception 'not logged in'; end if;
  for s in select shop_id from shop_members where user_id = public.me() loop
    delete from shop_members where shop_id = s and user_id = public.me();
    if not exists (select 1 from shop_members where shop_id = s) then
      delete from shops where id = s;
    end if;
  end loop;
end $$;
revoke all on function public.delete_my_data() from public;
grant execute on function public.delete_my_data() to anon, authenticated;
