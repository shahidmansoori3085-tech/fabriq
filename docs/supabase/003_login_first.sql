-- Login first (founder 2026-12-22): mobile number + SMS code, then the person's name,
-- the firm (optional) and the city, before the app opens; and every login on record.
-- Applied to project fabriq.

-- shops.name stays the firm's name; the person is new
alter table public.shops add column if not exists person text not null default '';

-- Right after the SMS code: the verified number is on record, even if the person
-- leaves before typing their name. Does nothing for someone already here.
create or replace function public.touch_login() returns uuid
language plpgsql security definer set search_path = public as $$
declare s uuid;
begin
  if public.me() is null or public.my_phone() is null then raise exception 'not logged in'; end if;
  perform pg_advisory_xact_lock(hashtext(public.me()));
  select shop_id into s from shop_members where user_id = public.me() limit 1;
  if s is not null then return s; end if;
  insert into shops (mobile) values (public.my_phone()) returning id into s;
  insert into shop_members (shop_id, user_id, role) values (s, public.me(), 'admin');
  return s;
end $$;
revoke all on function public.touch_login() from public;
grant execute on function public.touch_login() to anon, authenticated;

-- The person's details. The mobile is always the one the SMS code proved, never a typed one.
create or replace function public.save_profile(p_person text, p_firm text, p_city text) returns uuid
language plpgsql security definer set search_path = public as $$
declare s uuid;
begin
  if length(trim(coalesce(p_person, ''))) < 2 then raise exception 'name needed'; end if;
  if length(trim(coalesce(p_city, ''))) < 2 then raise exception 'city needed'; end if;
  s := public.touch_login();
  update shops set
    person = left(trim(p_person), 80),
    name = left(trim(coalesce(p_firm, '')), 120),
    city = left(trim(p_city), 80),
    mobile = public.my_phone(),
    updated_at = now()
  where id = s;
  return s;
end $$;
revoke all on function public.save_profile(text, text, text) from public;
grant execute on function public.save_profile(text, text, text) to anon, authenticated;

-- the record changes only through save_profile
revoke update on public.shops from anon, authenticated;

-- the admin list also says who the person is
drop function if exists public.admin_shops();
create or replace function public.admin_shops()
returns table (shop_id uuid, person text, name text, mobile text, address text, city text, created_at timestamptz,
               members bigint, jobs bigint, systems bigint, quotes bigint, last_active timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'not allowed'; end if;
  return query
    select s.id, s.person, s.name, s.mobile, s.address, s.city, s.created_at,
      (select count(*) from shop_members m where m.shop_id = s.id),
      (select count(*) from records r where r.shop_id = s.id and r.kind = 'project' and r.deleted_at is null),
      (select count(*) from records r where r.shop_id = s.id and r.kind = 'system' and r.deleted_at is null),
      (select count(*) from records r where r.shop_id = s.id and r.kind = 'quote' and r.id not like 'job.%' and r.deleted_at is null),
      (select max(r.synced_at) from records r where r.shop_id = s.id)
    from shops s order by s.created_at desc;
end $$;
revoke all on function public.admin_shops() from public;
grant execute on function public.admin_shops() to anon, authenticated;
