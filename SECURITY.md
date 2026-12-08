# Security policy

Global Fan Map is a small website where football fans show which team they support and see a world map of the results. This file says how to report a security problem and what happens next. A short version is shown on the site at `/security`.

## Reporting a vulnerability

Please report security problems **privately by e-mail**, not in a public issue or on social media.

The address is published on the website at `/.well-known/security.txt` (RFC 9116, `Contact:` field) and on the `/security` page. It is the operator's contact address (`NEXT_PUBLIC_CONTACT_EMAIL`); until it is set, `security.txt` answers 404.

Please include:

- what you found and why it matters,
- the page, API route or address it affects,
- steps to reproduce it (a request, a short script or screenshots),
- whether you have told anyone else.

## What happens next

- We confirm that we received your report **within 5 working days**.
- We look into it, tell you whether we can reproduce it, and keep you updated until it is fixed.
- When it is fixed, we are happy to credit you (or not, as you prefer).

There is **no bug bounty** and no payment for reports.

## In scope

- The website and its own code: the pages, the API routes under `/api` (voting, map budget), the admin area `/admin`.
- The database rules that protect votes (Row Level Security and the functions in `docs/schema.sql`).

## Out of scope

- The services we use (Vercel, Supabase, Cloudflare): report those to the provider.
- Denial-of-service or load tests, spam, social engineering, physical attacks.
- Findings that need a compromised device or browser.
- Missing best-practice headers or settings without a way to exploit them.

## Rules for testing

- Use only your own votes and test data; don't access, change or delete other people's data. If you reach any, stop and tell us.
- Don't run automated scanners that send large amounts of traffic or votes.
- Give us reasonable time to fix a problem before you talk about it publicly.

## Supported versions

Only the version currently deployed on the website is supported. Dependencies are checked by `npm audit` on every pull request (`.github/workflows/ci.yml`) and updated by Dependabot (`.github/dependabot.yml`).
