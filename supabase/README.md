# Hypothesis accounts

The static app built by `npm run build` uses Supabase project `getglgbyjyxezkwsmlus` in Hypo. The client only contains the project's publishable key. Apply migrations in order to a fresh Supabase project. Both migrations have already run on Hypo.

## Data boundaries

Guest research uses browser storage. Account research loads into memory and saves to one revisioned Postgres record per user. The 16 MiB limit includes inline study media. A stale revision blocks the save. Export a backup from Profile before leaving a tab with conflicting changes. Guest import copies the full device workspace into an empty account only. A Profile restore replaces the current workspace.

Private files use a separate 32 MiB per-file bucket. They are excluded from backup JSON. Shared rooms copy a study's title, claim, method and version. Owners grant access by researcher ID. Readers can review notes and contributors can add them. Revoking access prevents future reads but cannot undo previously viewed information. Notes use Realtime with a 30-second refresh fallback. The older workspace invitation and visibility controls do not grant other accounts access.

## Before public launch

Set the Supabase Site URL and allow the app's exact `/account/` and `/account/?reset=1` redirects for each approved origin. Test email delivery for confirmation and password recovery with production SMTP. Complete the PKCE flow in the originating browser. Configure Apple and Google credentials before enabling those providers. Verify authenticator enrollment, recovery, and two-browser collaboration with test users. Check the Auth leaked-password protection setting and security advisors.

## Verification

Run `npm run build`, then `node tests/accounts.cjs`, `node tests/workflows.cjs`, `node tests/analysis.cjs`, `node tests/homepage.cjs` and `node tests/website.mjs`. Run `supabase/tests/access.sql` in a test transaction with the project SQL editor. The fixtures roll back.
