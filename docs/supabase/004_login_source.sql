-- How a new login came to FabriQ (founder 2027-01-02, "all the details should come to us"): source,
-- the link's name, first page, first visit, phone and browser. Empty = a login from before this.
-- Goes away with the shop (delete_my_data). Nothing that was there is changed.
alter table public.shops add column if not exists came jsonb;

-- Noted once, by the login itself, only while it is new: a second phone later does not change it.
create or replace function public.note_source(p_came jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.me() is null then raise exception 'not logged in'; end if;
  if coalesce(p_came->>'from', '') = '' then return; end if;
  update shops set came = jsonb_strip_nulls(jsonb_build_object(
    'from', left(p_came->>'from', 40),
    'link', left(p_came->>'link', 60),
    'page', left(p_came->>'page', 80),
    'at', case when jsonb_typeof(p_came->'at') = 'number' then p_came->'at' end,
    'phone', left(p_came->>'phone', 20),
    'browser', left(p_came->>'browser', 20)))
  where came is null and created_at > now() - interval '15 minutes'
    and id in (select shop_id from shop_members where user_id = public.me());
end $$;
revoke all on function public.note_source(jsonb) from public;
grant execute on function public.note_source(jsonb) to anon, authenticated;

-- the Users page
create or replace function public.admin_came() returns table (shop_id uuid, came jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'not allowed'; end if;
  return query select s.id, s.came from shops s where s.came is not null;
end $$;
revoke all on function public.admin_came() from public;
grant execute on function public.admin_came() to anon, authenticated;
