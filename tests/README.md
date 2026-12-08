# Automated tests

Run everything with:

```
npm run dev      # in one window — the voting tests call the running app
npm test         # in another
```

`npm run test:offline` runs only the tests that need neither the database nor the running app (also run by CI, `.github/workflows/ci.yml`).

Uses Node's built-in test runner (Node 24 runs the TypeScript files directly), so there is no test framework to install.

| File | What it checks | Needs the app running? |
|---|---|---|
| `voting.test.ts` | The voting flow through `/api/votes`: a first vote is accepted, a duplicate is rejected, a finished or archived match is rejected, wrong team and malformed requests are rejected, a visitor's vote without a valid Turnstile token is rejected. | Yes |
| `security.test.ts` | Database security, by calling Supabase directly with the public key like any stranger could: no reading, inserting, changing or deleting votes; no editing matches, teams or leagues; `submit_vote()` and the rate-limit function cannot be called directly without the server secret; one address gets 20 vote attempts a minute. | No |
| `week.test.ts` | The match week (Monday to Sunday, Bratislava time): boundaries, the weeks of the clock changes, that the database's `week_start()` agrees with `src/lib/week.ts`, every automatic status change (`match_status_at()`), that the public can't run `rotate_matches()`, and that the old test match has been archived. | No |
| `map-data.test.ts` | The country shapes, labels and font of the MapLibre map (`public/data`, `public/fonts`, built by `scripts/build-countries.mjs`): every shape has a valid, unique ISO code, every country a vote can come from has a shape, no Antarctica, every label character has glyphs. | No |
| `privacy.test.ts` | The privacy pages: operator details appear only when all three variables are set (and a malformed e-mail never becomes a link); `/privacy` and `/privacy/sk` render, link to each other, and show the configured contact or the neutral placeholder. | Yes (the page check) |
| `map-budget.test.ts` | The monthly map budget applies to Mapbox only: with MapLibre `/api/map-load` and `/api/votes` never count, check or pause (`src/lib/mapBudgetPolicy.ts`). | No (no database either) |
| `security-headers.test.ts` | The security headers and Content-Security-Policy from `next.config.ts` (`src/lib/securityHeaders.ts`): exact hosts, no wildcards, no eval in production. | No (no database either) |
| `security-txt.test.ts` | `/.well-known/security.txt` (RFC 9116): fields, expiry 365 days after the build, no file without a valid contact e-mail. | No (no database either) |
| `colors.test.ts` | Team colors stay distinguishable for color-blind fans, on tricky pairs and on every match currently in the database, in light and dark mode. | No |

## What the tests touch

They use the Supabase project from `.env.local` with the **public anon key**. They also read `FANMAP_VOTE_SECRET` from `.env.local`: the voting tests send it to the app to identify themselves (they can't solve a Turnstile challenge and would hit the rate limit), and the rate-limit test needs it to call the rate-limit function.

The voting tests write real votes, but only to a hidden fixture: the league **"Internal tests"** (`is_active = false`, so the site never shows it or its matches) with two teams and two matches — one open (kickoff in 2099) and one from 2020. The 2020 match is archived automatically by `rotate_matches()` (it is far older than last week); the voting test accepts that, since voting is closed either way. Their fixed ids are in `tests/helpers.ts`. Each run adds one vote to the open test match and about 20 rows to the rate-limit log (deleted automatically after an hour); both are harmless and can be ignored.

If the fixture is ever deleted, recreate it in the Supabase SQL editor:

```sql
insert into public.leagues (id, name, slug, sport, is_active) values
  ('00000000-0000-4000-a000-000000000001', 'Internal tests', 'internal-tests', 'football', false);
insert into public.teams (id, league_id, name, short_name, primary_color, secondary_color, is_active) values
  ('00000000-0000-4000-a000-000000000011', '00000000-0000-4000-a000-000000000001', 'Test Home', 'TSH', '#C8102E', '#FFFFFF', false),
  ('00000000-0000-4000-a000-000000000012', '00000000-0000-4000-a000-000000000001', 'Test Away', 'TSA', '#0057B8', '#FFFFFF', false);
insert into public.matches (id, league_id, home_team_id, away_team_id, kickoff_at, status) values
  ('00000000-0000-4000-a000-000000000021', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000011', '00000000-0000-4000-a000-000000000012', '2099-01-01 12:00+00', 'upcoming'),
  ('00000000-0000-4000-a000-000000000022', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000011', '00000000-0000-4000-a000-000000000012', '2020-01-01 12:00+00', 'finished');
```

In the admin, leave the "Internal tests" league and its matches alone.
