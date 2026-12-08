#!/usr/bin/env bash
# Tests docs/migrations/2026-12-08-security-hardening.sql (and that the
# 2026-11-26 privacy migration still fits with it) on a local copy of the
# production database image, supabase/postgres 17.6.1.063 (same version as
# the live project, with the anon/authenticated roles, auth schema and
# pg_cron). Nothing touches the live project.
#
# Not part of `npm test` (needs Docker). Run from the repository root:
#   bash docs/migrations/2026-12-08-security-hardening.test.sh
# Every check prints PASS or FAIL; the script exits 1 on any FAIL.
#
# Steps, for each of the two orders (privacy → hardening, hardening → privacy):
#   1. schema as it is live today: docs/schema.sql from before this change
#      (git main), minus the not-yet-live privacy section and the new grants
#   2. apply the two migrations
#   3. check what the public key, a signed-in non-admin and the admin can do
# Then once more on a fresh database from the new docs/schema.sql alone, to
# show it produces the same privileges.
set -uo pipefail

IMAGE=supabase/postgres:17.6.1.063
PORT=54330
NAME=fanmap-sqltest
REPO=$(cd "$(dirname "$0")/../.." && pwd)
export PGPASSWORD=localtest
FAILS=0

psql_() { psql -h localhost -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
check() { # check <description> <sql returning t/f>
  local got
  got=$(psql_ -c "$2" 2>&1 | tail -1)
  if [ "$got" = "t" ]; then echo "PASS  $1"; else echo "FAIL  $1 (got: $got)"; FAILS=$((FAILS + 1)); fi
}
fails() { # fails <description> <sql that must raise an error>
  if psql_ -c "$2" >/dev/null 2>&1; then echo "FAIL  $1 (no error)"; FAILS=$((FAILS + 1)); else echo "PASS  $1"; fi
}
works() { # works <description> <sql that must succeed>
  local out
  if out=$(psql_ -c "$2" 2>&1); then echo "PASS  $1"; else echo "FAIL  $1 ($out)"; FAILS=$((FAILS + 1)); fi
}

apply() { # apply <file>: runs a whole SQL file, stops at the first error
  local out
  if out=$(psql_ -f "$REPO/$1" 2>&1); then echo "PASS  apply $1"; else echo "FAIL  apply $1 ($out)"; FAILS=$((FAILS + 1)); fi
}

fresh_db() {
  docker rm -f "$NAME" >/dev/null 2>&1
  docker run -d --name "$NAME" -e POSTGRES_PASSWORD=localtest -p "$PORT:5432" "$IMAGE" >/dev/null
  for _ in $(seq 1 60); do psql_ -c "select 1" >/dev/null 2>&1 && break; sleep 1; done
  sleep 3 # the image runs its own setup scripts right after the first start
  psql_ -c "create extension if not exists pg_cron" >/dev/null
}

# Live schema = the schema file before this change, without the section that
# is still waiting to be applied (PRIVACY: RETENTION).
live_schema() {
  git -C "$REPO" show "$(git -C "$REPO" merge-base HEAD origin/main):docs/schema.sql" |
    awk '/^-- PRIVACY: RETENTION/{skip=1} /^-- ROW LEVEL SECURITY/{skip=0} !skip'
}

seed() {
  psql_ <<'SQL' >/dev/null
insert into public.server_secrets (name, secret_hash) values ('vote', encode(sha256(convert_to('test-secret', 'UTF8')), 'hex'));
insert into auth.users (id, email) values
  ('00000000-0000-4000-b000-000000000001', 'admin@example.com'),
  ('00000000-0000-4000-b000-000000000002', 'someone@example.com');
insert into public.admin_users (user_id) values ('00000000-0000-4000-b000-000000000001');
insert into public.leagues (id, name, slug, sport) values ('00000000-0000-4000-a000-000000000001', 'L', 'l', 'football');
insert into public.teams (id, league_id, name, short_name, primary_color, secondary_color) values
  ('00000000-0000-4000-a000-000000000011', '00000000-0000-4000-a000-000000000001', 'Home', 'HOM', '#C8102E', '#FFFFFF'),
  ('00000000-0000-4000-a000-000000000012', '00000000-0000-4000-a000-000000000001', 'Away', 'AWA', '#0057B8', '#FFFFFF');
insert into public.matches (id, league_id, home_team_id, away_team_id, kickoff_at) values
  ('00000000-0000-4000-a000-000000000021', '00000000-0000-4000-a000-000000000001',
   '00000000-0000-4000-a000-000000000011', '00000000-0000-4000-a000-000000000012', now() + interval '3 days');
SQL
}

# auth.uid() in this image (without the Auth server's own migrations) reads
# request.jwt.claim.sub; the live project reads request.jwt.claims. Both are set.
AS_ANON="set role anon; set request.jwt.claims = '{\"role\":\"anon\"}';"
AS_USER="set role authenticated; set request.jwt.claims = '{\"sub\":\"00000000-0000-4000-b000-000000000002\",\"role\":\"authenticated\"}'; set request.jwt.claim.sub = '00000000-0000-4000-b000-000000000002';"
AS_ADMIN="set role authenticated; set request.jwt.claims = '{\"sub\":\"00000000-0000-4000-b000-000000000001\",\"role\":\"authenticated\"}'; set request.jwt.claim.sub = '00000000-0000-4000-b000-000000000001';"
M=00000000-0000-4000-a000-000000000021

run_checks() {
  echo "-- public key (anon)"
  check "reads leagues, teams, matches" "$AS_ANON select (select count(*) from public.leagues) = 1 and (select count(*) from public.teams) = 2 and (select count(*) from public.matches) = 1;"
  works "votes through submit_vote()" "$AS_ANON select public.submit_vote('$M', '00000000-0000-4000-a000-000000000011', 'SK', 'device-1', 'test-secret');"
  check "reads match_results (the new vote is counted)" "$AS_ANON select sum(vote_count) = 1 from public.match_results where match_id = '$M';"
  works "rate limiter and map budget functions still run" "$AS_ANON select public.register_vote_attempt(encode(sha256('1.2.3.4'), 'hex'), 'test-secret'), public.register_map_load('test-secret', 49000), public.get_map_budget(49000);"
  fails "cannot insert into feedback" "$AS_ANON insert into public.feedback (type, message) values ('x', 'y');"
  fails "cannot insert into votes" "$AS_ANON insert into public.votes (match_id, team_id, country_code, voter_hash) values ('$M', '00000000-0000-4000-a000-000000000011', 'SK', 'direct');"
  fails "cannot read votes" "$AS_ANON select * from public.votes;"
  fails "cannot read feedback" "$AS_ANON select * from public.feedback;"
  fails "cannot update matches" "$AS_ANON update public.matches set status = 'finished';"
  fails "cannot delete matches" "$AS_ANON delete from public.matches;"
  check "no privilege on votes/feedback at all (GraphQL advisor)" "select not has_table_privilege('anon', 'public.votes', 'select,insert,update,delete') and not has_table_privilege('anon', 'public.feedback', 'select,insert,update,delete');"

  echo "-- signed in, not admin"
  fails "cannot insert a match (RLS)" "$AS_USER insert into public.matches (league_id, home_team_id, away_team_id, kickoff_at) values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000011', '00000000-0000-4000-a000-000000000012', now());"
  check "sees no feedback rows (RLS)" "$AS_USER select count(*) = 0 from public.feedback;"
  fails "cannot read votes" "$AS_USER select * from public.votes;"

  echo "-- admin"
  works "inserts a match" "$AS_ADMIN insert into public.matches (id, league_id, home_team_id, away_team_id, kickoff_at) values ('00000000-0000-4000-a000-000000000023', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000011', '00000000-0000-4000-a000-000000000012', now() + interval '5 days');"
  check "updates a match" "$AS_ADMIN with u as (update public.matches set is_featured = true where id = '00000000-0000-4000-a000-000000000023' returning 1) select count(*) = 1 from u;"
  works "inserts and updates a league and a team" "$AS_ADMIN insert into public.leagues (name, slug, sport) values ('L2', 'l2', 'football'); update public.teams set name = 'Home FC' where short_name = 'HOM';"
  works "reads feedback" "$AS_ADMIN select count(*) from public.feedback;"
  fails "cannot delete a match" "$AS_ADMIN delete from public.matches where id = '00000000-0000-4000-a000-000000000023';"
  fails "cannot truncate" "$AS_ADMIN truncate public.leagues cascade;"
  fails "cannot read votes" "$AS_ADMIN select * from public.votes;"

  echo "-- scheduled jobs and privacy migration"
  check "four cron jobs" "select array_agg(jobname order by jobname)::text = '{anonymize-old-votes,purge-old-feedback,purge-vote-attempts,rotate-matches}' from cron.job;"
  works "rotate_matches(), anonymize_old_votes() and the purge statements run" "select public.rotate_matches(); select public.anonymize_old_votes(); delete from public.vote_attempts where attempted_at < now() - interval '1 hour'; delete from public.feedback where created_at < now() - interval '180 days';"
  check "anonymize_old_votes() not callable by anon/authenticated" "select not has_function_privilege('anon', 'public.anonymize_old_votes()', 'execute') and not has_function_privilege('authenticated', 'public.anonymize_old_votes()', 'execute');"

  echo "-- objects created later"
  psql_ -c "create table public.later_table (id int); create function public.later_fn() returns int language sql as 'select 1';" >/dev/null
  check "a new table is closed to anon and authenticated" "select not has_table_privilege('anon', 'public.later_table', 'select') and not has_table_privilege('authenticated', 'public.later_table', 'select');"
  check "a new function is not executable by anon or authenticated" "select not has_function_privilege('anon', 'public.later_fn()', 'execute') and not has_function_privilege('authenticated', 'public.later_fn()', 'execute');"
  psql_ -c "drop table public.later_table; drop function public.later_fn();" >/dev/null
}

grants_snapshot() {
  psql_ -c "select string_agg(table_name || ':' || grantee || ':' || privilege_type, ',' order by table_name, grantee, privilege_type)
              from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated');"
}

for order in "privacy hardening" "hardening privacy"; do
  echo "== live schema, then migrations in this order: $order"
  fresh_db
  live_schema | psql_ >/dev/null || { echo "FAIL  loading the live schema"; FAILS=$((FAILS + 1)); }
  for m in $order; do
    case $m in
      privacy) f=docs/migrations/2026-11-26-privacy-retention.sql ;;
      hardening) f=docs/migrations/2026-12-08-security-hardening.sql ;;
    esac
    apply "$f"
  done
  echo "(second run of the hardening migration:)"
  apply docs/migrations/2026-12-08-security-hardening.sql
  seed
  run_checks
  after_migrations=$(grants_snapshot)
done

echo "== fresh database from the new docs/schema.sql"
fresh_db
apply docs/schema.sql
seed
run_checks
if [ "$(grants_snapshot)" = "$after_migrations" ]; then echo "PASS  same table privileges as live schema + migrations"; else echo "FAIL  table privileges differ from live schema + migrations"; FAILS=$((FAILS + 1)); fi

docker rm -f "$NAME" >/dev/null 2>&1
echo "== $FAILS failed"
[ "$FAILS" -eq 0 ]
