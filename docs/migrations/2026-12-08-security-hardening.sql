-- Security hardening (2026-12-08). NOT YET APPLIED to production: the owner
-- runs it in the Supabase SQL Editor after review, AFTER
-- 2026-11-26-privacy-retention.sql (order and checks: README "Databázové
-- migrácie"). docs/schema.sql already shows the result. Tested on
-- supabase/postgres 17.6.1.063 (the production version) with
-- docs/migrations/2026-12-08-security-hardening.test.sh.
--
-- Why: Row Level Security already decides which ROWS anon/authenticated
-- see, but both roles still hold every TABLE privilege (Supabase's default
-- grants: select, insert, update, delete, truncate, references, trigger on
-- every table and view in public). That is one safety net instead of two:
-- one mistaken policy, or a new table without RLS, and the public key can
-- read or write it. Here the grants are cut down to what the app calls
-- (checked with grep on .from( and .rpc( in src/, 2026-12-08):
--
--   public key (anon):   select on leagues, teams, matches (public pages)
--                        and match_results (results, also read straight
--                        from the browser). Everything else goes through
--                        SECURITY DEFINER functions (submit_vote,
--                        register_vote_attempt, register_map_load,
--                        get_map_budget), which keep their own grants.
--   signed in (authenticated, i.e. the admin in /admin):
--                        select, insert, update on leagues, teams, matches;
--                        select on match_results and feedback. No delete,
--                        truncate, references or trigger anywhere, nothing
--                        on votes.
--
-- RLS stays exactly as it was (plus 1. below); the grants only take away
-- what no policy allowed anyway, except feedback (1.).
--
-- Running it twice is safe.

begin;

-- 1. FEEDBACK: NO PUBLIC INSERTS ------------------------------------------------
-- The app has no feedback form, yet the public key could insert unlimited
-- rows (e-mail and free text) through this policy. Admins keep reading.
drop policy if exists "public can submit feedback" on public.feedback;

-- 2. TABLE PRIVILEGES -------------------------------------------------------------
-- "all tables" includes views (match_results). server_secrets,
-- vote_attempts, map_load_counter and admin_users already had no grants.
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select on public.leagues, public.teams, public.matches, public.match_results to anon;

grant select, insert, update on public.leagues, public.teams, public.matches to authenticated;
grant select on public.match_results, public.feedback to authenticated;

-- 3. FUTURE TABLES, SEQUENCES AND FUNCTIONS ----------------------------------------
-- Supabase grants anon/authenticated everything on each NEW table, sequence
-- and function the postgres role creates in public. Turned off, as the
-- Supabase guide "Securing your API" recommends
-- (https://supabase.com/docs/guides/api/securing-your-api, "Revoke default
-- privileges"): a new object stays closed until a migration grants exactly
-- what is needed. This file's existing functions all have explicit grants.
--
-- Limits (checked on supabase/postgres 17.6.1.063):
--  * Only objects created by the postgres role (SQL Editor, migrations).
--    The same defaults held by supabase_admin can't be changed from the
--    SQL Editor ("permission denied"); supabase_admin creates platform
--    objects, not ours.
--  * PostgreSQL itself lets every role (PUBLIC) execute a new function.
--    That default is global, not per schema, so it is revoked without
--    "in schema"; it then also applies to functions postgres creates in
--    other schemas. New functions therefore need
--    "grant execute ... to <role>" — the pattern docs/schema.sql already
--    follows (revoke all ... from public; grant execute ... to ...).
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

commit;

-- CHECKS (run after applying; read-only) ------------------------------------------
-- a) Grants: anon only SELECT on 4 objects; authenticated as listed above.
--    select table_name, grantee, string_agg(privilege_type, ',' order by privilege_type)
--      from information_schema.role_table_grants
--     where table_schema = 'public' and grantee in ('anon', 'authenticated')
--     group by 1, 2 order by 1, 2;
-- b) Policies on feedback: only "admins can read feedback".
--    select polname from pg_policy where polrelid = 'public.feedback'::regclass;
-- c) Supabase → Advisors → Security: "Public Can See Object in GraphQL
--    Schema" no longer lists votes and feedback (and "Signed-In Users …"
--    no longer lists votes).
--
-- UNDO (only if something breaks; restores Supabase's defaults):
--   begin;
--   create policy "public can submit feedback" on public.feedback for insert to anon, authenticated with check (true);
--   grant all on all tables in schema public to anon, authenticated;
--   revoke all on public.server_secrets, public.vote_attempts, public.map_load_counter, public.admin_users from anon, authenticated;
--   alter default privileges for role postgres in schema public grant all on tables to anon, authenticated;
--   alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated;
--   alter default privileges for role postgres in schema public grant all on functions to anon, authenticated;
--   alter default privileges for role postgres grant execute on functions to public;
--   commit;
