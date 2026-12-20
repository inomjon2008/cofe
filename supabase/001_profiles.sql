begin;
create table if not exists public.coffee_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(char_length(trim(display_name)) between 1 and 60)
);
alter table public.coffee_profiles enable row level security;
revoke all on public.coffee_profiles from public, anon, authenticated;
grant select,insert,update on public.coffee_profiles to authenticated;
drop policy if exists coffee_own_profile on public.coffee_profiles;
create policy coffee_own_profile on public.coffee_profiles
 for all to authenticated using ((select auth.uid())=user_id)
 with check ((select auth.uid())=user_id);
commit;
