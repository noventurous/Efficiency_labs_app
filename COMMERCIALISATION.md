# Efficiency Labs commercialisation register

Last verified: 2026-12-07. Owner: Sarah. Development: unified-studio. Production remains unchanged. This public register contains no credentials, customer data, or private account details.

Status rules: [x] = implemented AND supported by evidence for the stated scope; [ ] = open. BUILD = committed, validation outstanding. OWNER = requires owner action at the stated dependency. No paid release until all mandatory gates pass. Reassess on each development increment and record commit, CI run and production evidence. Optional work is excluded from the launch denominator.

## A — Product baseline (verified)
- [x] A01 Preserve existing repositories and original deployments. Development branch isolated; main has not been merged.
- [x] A02 Integrate Assurance Studio, Portfolio Intelligence and readiness diagnostics; core/browser suite passed.
- [x] A03 Restore six-module full Field Guide; SVG and PNG export tested.
- [x] A04 Recover and integrate all eight original AuditPilot assets; original source preserved separately.
- [x] A05 Verify all 14 AuditPilot rules, browser workflow, OCR, PDF and CSV with synthetic records.
- [x] A06 Remove insecure URL-based paid access and disable checkout in integrated preview.
Evidence: [integrated CI](https://github.com/noventurous/Efficiency_labs_app/actions/runs/47743013844), [recovery CI](https://github.com/noventurous/Efficiency_labs_app/actions/runs/47742282085). Scope: tested development preview, not production certification.

## B — Commercial foundation (P0)
- [x] B01 Versioned customer/account/membership, product, entitlement and payment-event schema; migration constraints passed in SQLite CI and actual local Wrangler D1 migration passed (CI 47747236862). Remote D1 migration also confirmed by owner terminal (B07).
- [x] B02 Public preview artifact allowlist implemented and tested; backend files, tests and migrations excluded. Production HTTP verification remains E02.
- [x] B03 Select managed identity provider: Clerk selected for hosted identity/recovery, short-lived signed sessions, free allowance and fit with D1. Configuration contract documented. Actual tenant settings, vendor privacy review and production domain eligibility remain B04/D01/E02.
- [x] B04 Staging identity and account provisioning verified. Signed-token negative tests passed (CI 47746654547); fixture browser tests passed (CI 47747114775). Owner screenshots confirm real Clerk registration, corrected session-token verification, authenticated workspace, owner role and disabled products; owner explicitly confirmed sign-out returns the sign-in form. Production identity tenant, recovery and session-revocation policy remain B08/E02/E05.
- [ ] B05 BUILD — membership and entitlement endpoints passed local isolation, disabled-product, and revocation tests (CI 47746654547). Owner-only membership listing and member revocation endpoints implemented with SQL authorization at mutation time; regression tests passed (CI 47751443327). Protected paid-feature API now checks account and entitlement both before access and within SQL writes; negative tests passed (CI 47945087784). Platform operator administration and real staging entitlement smoke test remain outstanding.
- [ ] B06 BUILD — customer dashboard and server-reported product access passed fixture browser tests (CI 47747114775). Protected Professional/Transformation assurance snapshot register implemented, with versioned server-calculated self-reported readiness, dated history and comparison; API tests and local Wrangler D1 migration passed (CI 47945087784); updated API regression also passed (CI 47945286104). Paid-feature browser fixture test passed; all five jobs successful (CI 47945286104). Staging migration and actual entitlement validation outstanding.
- [x] B07 Worker routing and D1 integration verified for staging: local Wrangler migration and HTTP boundary tests passed (CI 47747236862); owner terminal confirms remote migration, disabled five-product catalog and Worker deployment; owner browser screenshot confirms authenticated workspace and server-reported access via the deployed API. Remote public-file exclusion and broader production-like smoke tests remain E02.
- [ ] B08 BUILD — owner-scoped workspace JSON export and idempotent deletion review request implemented; no automated erasure or third-party record deletion. Synthetic export and deletion request authorization tests passed (CI 47976893301); browser regression passed (all five jobs successful, CI 47976979360). Recovery, retention policy, review and actual deletion workflow remain outstanding.

Foundation evidence: [four successful CI jobs](https://github.com/noventurous/Efficiency_labs_app/actions/runs/47745571145). See commercial/IDENTITY.md for configuration and unresolved gates.

## C — Revenue infrastructure (P0)
- [ ] C01 Confirm initial sellable scope and feature entitlements; validate actual value versus free preview. OWNER approves selected launch offer and pricing, after comparison.
- [ ] C02 BUILD — test-only one-time Assurance Professional checkout route, immutable server-owned price/order/customer binding and idempotency implemented. Synthetic checkout and fulfillment backend tests passed (commercial-foundation job, CI 47951604151); Owner supplied product and price identifiers for proposed Professional test offer (not published here); Stripe sandbox status, price attributes and product association still require authenticated verification. Owner approval and real Stripe sandbox configuration outstanding. Other product checkouts not enabled. Both product and price identifiers now required by server; synthetic price-to-product association tests passed (CI 47955986776). Actual Stripe product/price verification remains pending. Sandbox checkout/portal additionally restricted to one explicitly configured tester subject; new tests pending.
- [ ] C03 BUILD — isolated test-mode raw-body HMAC signature verifier, five-minute timestamp window, event shape validation and negative tests passed (commercial-foundation job, CI 47945286104). Test-only signed completion webhook now re-fetches session, line items and payment intent, checks order/customer/price/payment state, and uses an atomic event + entitlement batch. Synthetic payment verification, atomic duplicate-event handling and immutable payment binding tests passed (CI 47951604151); refund/dispute processing, reconciliation and real sandbox testing remain open.
- [ ] C04 BUILD — one-time test payment refund/dispute holds and access revocation implemented; late completion cannot restore held access. Synthetic refund/dispute, late completion and duplicate-event tests passed (commercial-foundation job, CI 47955986776). Subscription paid-period/expiry, cancellation, failure and price/ownership decision policy implemented as an isolated module; new tests pending. Actual subscription creation, signed-event reconciliation and final policy approval remain outstanding.
- [ ] C05 BUILD — owner-only test purchase history, refresh and checkout UI implemented; Backend owner-only purchase history tests passed; expanded browser regression passed (all five jobs successful, CI 47955986776). Authenticated test Customer Portal session implemented, requires explicit sandbox configuration with subscription mutation and shareable login disabled. Synthetic portal authorization and session binding tests passed (CI 47976893301). Subscription history and real portal test remain open.
- [ ] C06 Test checkout and fulfillment in Stripe sandbox including duplicate/out-of-order events, cancellation, refunds and failed payments. OWNER enters test secrets directly in secure platform, never in chat or repo.
- [ ] C07 Confirm real price IDs, tax setup, receipts, refunds and payout reconciliation; OWNER configures live secrets only after staging sign-off.

## D — Trust, risk and service operations (P0/P1)
- [ ] D01 Data inventory, purpose, processing locations and vendor assessment; maintain local-first receipt handling and no financial documents in logs.
- [ ] D02 Threat model, dependency/license review, vulnerability remediation, security headers, rate limits, input validation and penetration-oriented negative tests.
- [ ] D03 Draft privacy notice, terms/licence, refund/cancellation and product limitation disclosures; OWNER/professional reviews jurisdiction and approves final text.
- [ ] D04 Business registration, tax/GST/HST applicability and accounting setup; OWNER/professional decision, not assumed complete.
- [ ] D05 Backup/restore, deletion and incident-response runbooks; perform recovery drill and record evidence.
- [ ] D06 Customer support contact, ticket workflow, triage and response targets; establish operational capacity and owner-approved commitments.
- [ ] D07 BUILD — explicitly allowlisted platform-operator aggregate summary endpoint implemented, deny-by-default, no customer rows or identifiers returned. Synthetic operator authorization tests passed (CI 47976893301); aggregate dashboard UI implemented, browser regression passed (all five jobs successful, CI 47976979360). Real operator configuration, exception resolution and support operations remain outstanding.
- [ ] D08 Consent-aware minimal usage metrics and operational alerts; test logging redaction, quota/budget alerts and failure recovery.

## E — Controlled beta and paid launch (P1)
- [ ] E01 Product-specific onboarding, sample workflows, knowledge base, accessibility and mobile/desktop QA; independent review of claims/methodology.
- [ ] E02 Staging deploy and smoke tests with production-like security; OWNER authorizes deployment binding and domain configuration when ready. No replacement of existing Worker before backup/rollback verification.
- [ ] E03 Free beta release after security/privacy checks; measure activation, time to first value, support demand and defects. OWNER confirms beta publication.
- [ ] E04 Pilot users and willingness-to-pay validation; OWNER approves target audience, recruitment and launch pricing; record real evidence (not fabricated reviews).
- [ ] E05 Verify full paid customer lifecycle in production, rollback, support readiness and release sign-off; OWNER authorizes live checkout and final cutover.
- [ ] E06 Launch limited paid cohort, reconcile first transactions, monitor errors/support and review retention; document go/no-go decision.

## Owner action queue
OWNER: staging D1 and Clerk development setup completed. Owner terminal and browser evidence confirm remote migration, deployment, real sign-in and account workspace with five disabled products. Owner confirmed sign-out returns the sign-in form; staging authentication smoke test complete. No immediate owner action. Next owner decision is initial sellable scope and pricing; protected feature browser tests passed and first test checkout backend passed. Owner supplied Professional product and price identifiers. Refund/dispute backend and checkout UI committed; synthetic commercial backend passed. Sandbox checkout now tester-restricted. Read-only Stripe product/price preflight and staging handoff instructions committed; actual preflight and secret installation still outstanding; confirm legacy links are deactivated and verify sandbox price via Stripe API before activation. No additional resources or secrets needed now. Later: Stripe test/live configuration, business/legal approvals and launch approval. No paid service, production cutover or recurring expense is authorized by this register.

## Deferred until justified
Enterprise SSO, advanced multi-user hierarchy, server storage of raw receipts, mobile apps, paid LLMs, external accounting integrations, elaborate CRM/marketing automation. Do not count deferred work as launch blockers.
