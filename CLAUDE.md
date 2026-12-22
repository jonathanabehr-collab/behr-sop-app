# SOP Library

Searchable library of agency procedures, with an AI helper, for Contractor Insurance Pros.

- Live: https://behr-sop-app.vercel.app (Vercel publishes `main` automatically)
- React 18 with Vite. No router, no Supabase library.

## How it works

| File | Job |
|---|---|
| `src/App.jsx` | The whole interface |
| `src/LoginGate.jsx` | Team password screen |
| `src/lib/api.js` | Browser calls to `/api/data` |
| `api/login.js` | Checks `TEAM_PASSWORD`, sets the signed cookie |
| `api/data.js` | The only route to the database. Lists the allowed tables, actions and columns |
| `api/ai.js` | Sends questions to Claude. Sign-in required |
| `api/_lib/session.js` | Signs and checks the login cookie |

Files in `api/` are Vercel functions written as ES modules (`import`, `export default`). Keep them that way.

Vercel settings: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `TEAM_PASSWORD`, `SESSION_SECRET` (32+ characters),
`ANTHROPIC_API_KEY`.

## Things that will bite you

- **A new column needs three edits:** the database, the `columns` list in `api/data.js`, and `App.jsx`.
- `sop_config` holds three rows: `stages`, `discs` and `tags`. They fill the dropdowns.
- **The AI costs money per use.** `api/ai.js` sets the model and the length limit on the server and ignores what
  the browser asks for. Keep it that way, and never remove its sign-in check. To change the model, edit `MODEL` there.
- The AI helper sends the SOP list with each question. Do not put client information in SOPs.

## Who you are working with

Jonathan owns the agency and is not a developer. Explain changes in plain English, skip jargon, and give
exact click-by-click steps when he has to do something himself. If an idea has a problem, say so.

## Security rules (do not break these)

These apps used to let the browser talk straight to Supabase, which left client data open to anyone with the
public key. That was closed on December 22, 2026. Keep it closed:

1. **The browser never talks to Supabase.** All data goes through `/api/data`, which check the login first.
2. **Never** grant `anon` or `authenticated` access to a table, add an allow-all policy, or turn off Row-Level
   Security. "RLS enabled, no policy" in the Security Advisor is intended: it means server only.
   If you see `permission denied for table`, the fix is in the server code, not the database permissions.
3. **Never** put `SUPABASE_SECRET_KEY`, `SESSION_SECRET` or `TEAM_PASSWORD` in client code, in a file in this repo, in
   logs, or in a variable starting with `NEXT_PUBLIC_`, `VITE_` or `REACT_APP_`. Never ask for them in chat.
4. Every new server route must check `isSignedIn` before doing anything else.
5. New tables: enable RLS and `revoke all ... from anon, authenticated` in the same script that creates them.

## Ask Jonathan first

- Anything that changes the live database: tables, permissions, or bulk edits and deletes. Show the SQL, say what
  it does in plain English, make sure there is a backup and an undo, then wait for a clear yes.
- Anything that changes sign-in or deletes features.
- Merging or pushing to `main`. **`main` publishes to the live site within minutes**, and the team uses it daily.
  Work on a branch, show him the change, then ask.

## Shared database

Supabase project `fkrkdkizdgrwvmmnlacz` is shared by Pipeline (`accounts`, `archived_accounts`), Policy Tracker
(`policies`) and SOP Library (`sops`, `sop_config`). There is no separate test database, so previews and local
runs that have the real key change real client data. This app uses only `sops` and `sop_config`. Leave the other tables alone,
including the `acr` schema, which belongs to a separate project.

Settings are set for Production only, so sign-in does not work on Vercel preview links. Test with made-up data
and a stand-in database, never with real client records.

## Before you call a change done

`npm install && npm run build`, then check in a browser: sign in, add an SOP, edit it, refresh and confirm it saved,
delete it, and ask the AI one question.
