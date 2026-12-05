# TRUST DNA
Family identity verification: React + Vite front end, Supabase (Postgres, Auth, Realtime) back end.

## Run
    npm install
    npm run dev        # uses the Supabase project in .env.production unless .env.local overrides it
    npm test           # message check tests
    npm run build      # output in dist/

## Deploy
Upload `dist/` to any static host, or import this folder into Netlify or Vercel (config files included).
In Supabase: Authentication > Sign In / Providers > Email > turn "Confirm email" off for the demo,
or keep it on and configure your own SMTP server and Site URL.

## Security model
- Browsers can only read rows that row level security allows (their own family).
- All writes go through database functions that check the caller. Only the intended recipient can
  approve or reject; self-requests are blocked by a function and a table constraint.
- Requests expire after five minutes (enforced on response, swept every minute by pg_cron).
- Only the publishable key is in the front end. No service role key is used anywhere.

## Tests
- `tests/security.sql`: 32 authorization tests, wrapped in a transaction that rolls back.
- `tests/e2e.py`: two-user browser test against a local Postgres + PostgREST with a stand-in auth server
  (`tests/local/`).

## Limits
An approval shows that someone signed in to that account said yes. It does not detect a stolen password,
an unlocked phone or coercion. There is no password reset screen or push notification yet.
