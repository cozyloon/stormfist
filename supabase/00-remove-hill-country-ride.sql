-- PERMANENTLY removes the old Hill Country Ride leaderboard from this Supabase project. This cannot be undone.
-- Run it once: Supabase dashboard, project opdusdnpjwfgdzdbjyce, SQL Editor, paste, Run.
-- Only the things that game created are named here. There is no CASCADE, so if anything else depends on them it stops and changes nothing.
-- Player sign-ins (auth.users) are left alone.
begin;
drop function if exists public.get_leaderboard();
drop function if exists public.submit_ride(uuid, text, integer, integer, integer, integer, integer, integer, integer, boolean, integer);
drop function if exists public.start_ride();
drop table if exists public.scores;
drop table if exists public.rides;
commit;
-- What is left in the public schema. An empty result means it is clear.
select table_name from information_schema.tables where table_schema = 'public' order by 1;
