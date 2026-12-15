# Phase 9 · Free release checklist

No public deployment or live charges. Use a dedicated QA mailbox. Keep addresses, credentials and links out of this repository.

## 1. Email and account recovery

- [x] Verify signup sends email, rejects sign-in before confirmation, and records confirmation after the recipient opens the link.
- [x] Request password recovery from the account page. Confirm provider acceptance and receipt in the QA inbox.
- [ ] Complete the recovery callback in the initiating browser, choose a private password, sign in again and verify the old link cannot be reused. Check redirect allowlists before release. Confirm delivery outside the project team with approved SMTP.

## 2. Cloud synchronization

- [x] Test two independent in-memory clients, save in both directions across reloads, preserve conflicting drafts and export unsaved data.
- [x] Verify insert, revision update, stale write rejection and readback in a rolled-back authenticated database transaction. Confirm zero test records remain.
- [ ] Repeat with two signed-in devices. Save on A, reopen on B, edit on B and reopen on A. Make a conflicting edit from a stale tab, export its draft before reload and confirm isolation after sign-out. Synchronization currently retrieves changes on workspace open.

## 3. Free and Pro boundaries

- [x] Keep core research, export, saved map viewing and simulated examples accessible on Free. Restrict the guided designer, saved-study models, connection editing and manuscript generation to verified sandbox Pro.
- [x] Test cancellations, mismatched accounts, live-mode rejection, stale status and failed verification. The server checks Stripe and the UI applies the decision. Static assets contain local algorithms and cannot enforce licensing independently.
- [ ] Exercise the complete checkout and cancellation cycle against a connected sandbox Worker. Verify downgrade preserves research. Before paid release, protect any premium server operations individually.

## 4. Security and performance

- [x] Check Supabase security advisor, workspace isolation, billing signatures, callback privacy, security headers and initial bundle sizes across nine routes.
- [ ] Verify headers on the intended host and measure interaction and loading on a real mobile device before launch. This pass covers application checks, not an independent security audit.

Run npm run build, then the accounts, recovery, workflows, analysis, homepage, website, billing and performance suites in tests/. Performance checks measure compressed initial JavaScript only. PDF and spreadsheet libraries load on demand.
