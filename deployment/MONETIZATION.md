# Hypothesis pricing experiment

Keep the existing research tools, local storage, account sync and exports free. Test willingness to pay for additional hosted storage, longer version history and scheduled backups. Ask researchers which of these would justify upgrading before enforcing limits. Preserve read access and export after cancellation.

Test Pro at USD 9 monthly or 90 annually per researcher, including applicable tax. Annual subscribers save 18 dollars compared with twelve monthly payments. Individual and Organization distinguish personal and business use. Each checkout covers one account. Consider pooled storage, team roles and consolidated billing for organizations once research groups request them. Organization benefits remain proposals. See the Phase 9 checklist for access checks.

## Sandbox only

Worker variables for the Embervion LLC sandbox

    STRIPE_MONTH_PRICE=price_1UmoWP32mtWzBQVgMkNIj8Wp
    STRIPE_YEAR_PRICE=price_1UmoWT32mtWzBQVgZS1QbQEv
    STRIPE_ORG_MONTH_PRICE=price_1UmoWZ32mtWzBQVgdPup6sxU
    STRIPE_ORG_YEAR_PRICE=price_1UmoWc32mtWzBQVgtyKxgJui

Keep STRIPE_SECRET_KEY (test only), STRIPE_WEBHOOK_SECRET and SUPABASE_SECRET_KEY in the server secret store. Keep billing disabled on static previews. Before testing on the app host, configure the sandbox customer portal and register /api/billing/webhook for customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, invoice.paid and invoice.payment_failed. Test checkout, renewal, failed payment and cancellation with a verified test account. Check Supabase Auth redirect allowlists for /account/ and /account/?reset=1 and verify email delivery through SMTP.

The sandbox has a fictional address and no tax registrations. Before accepting payments confirm applicable permits, product classifications and tax settings. Live billing requires separate configuration and review. No website deployment is part of this phase.

## Phase 8 feature allocation

The open preview ended with Phase 9. Free includes the simulated Models and Manuscript examples and read access to existing connections. Sign-in is still required for account features. Existing users keep their research and exports.

| Proposed tier | Scope | Status |
| --- | --- | --- |
| Free | Guest workspace, core studies and forks, preregistration, revisions, evidence, templates, charts, descriptive statistics, comparisons, PDF reports, citations, import, export, backups, account sync and private rooms with notes | Existing |
| Pro | Guided experiment design, simple linear regression, one-way ANOVA, annotated study map and manuscript generation | Sandbox Pro for saved studies |
| Organization | Pro plus central administration, seat management, assignments, formal review and consolidated billing | Future work |

The Organization option in sandbox checkout is a single business-use license. No organization bundle is for sale. Keep the price per seat and any bundle discount undecided until a team pilot. Validate willingness to pay using voluntary interviews about which tools saved researchers time. The server checks sandbox subscription status. The browser applies the resulting controls to local computation. The static preview cannot grant paid access.
