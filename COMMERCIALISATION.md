# Efficiency Labs commercialisation register

Last verified: 2026-12-06. Owner: Sarah. Development: unified-studio. Production remains unchanged. This public register contains no credentials, customer data, or private account details.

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
- [x] B01 Versioned customer/account/membership, product, entitlement and payment-event schema; migration constraints passed in SQLite CI and actual local Wrangler D1 migration passed (CI 47747236862). Remote D1 migration remains B07.
- [x] B02 Public preview artifact allowlist implemented and tested; backend files, tests and migrations excluded. Production HTTP verification remains E02.
- [x] B03 Select managed identity provider: Clerk selected for hosted identity/recovery, short-lived signed sessions, free allowance and fit with D1. Configuration contract documented. Actual tenant settings, vendor privacy review and production domain eligibility remain B04/D01/E02.
- [ ] B04 BUILD — backend JWT verification and atomic personal account provisioning passed local signed-token and SQLite-adapter negative tests (CI 47746654547). Customer sign-in/sign-out UI committed; corrected API configuration tests passed (CI 47747114775), fixture sign-in, provisioning, product status and sign-out browser tests passed (CI 47747114775); Clerk development issuer and matching public key received; Live Clerk widget loaded; owner screenshot confirms test-user registration and sign-in. App API rejects session (401 shown by UI); audience configuration is leading hypothesis, not confirmed root cause. Real account provisioning and entitlement verification blocked pending correction.
- [ ] B05 BUILD — membership and entitlement endpoints passed local isolation, disabled-product, and revocation tests (CI 47746654547). Administrative permissions, revocation workflow and paid feature integration still outstanding.
- [ ] B06 BUILD — customer dashboard and server-reported product access passed fixture browser tests (CI 47747114775). Implement at least one materially valuable server-side paid feature for first paid product; publicly downloadable client code is not a paid security boundary.
- [ ] B07 BUILD — staging/local Worker configuration and D1 binding template committed; local Wrangler D1 migration and HTTP boundary tests passed (CI 47747236862; all five jobs successful). OWNER supplied staging database UUID; not reproduced in public register. Owner-local staging configuration and preflight/deployment script prepared; remote binding, migration and real authenticated API tests remain outstanding.
- [ ] B08 Implement account access/recovery, account export/deletion, minimum data retention and customer isolation; test negative cases and shared-device behavior.

Foundation evidence: [four successful CI jobs](https://github.com/noventurous/Efficiency_labs_app/actions/runs/47745571145). See commercial/IDENTITY.md for configuration and unresolved gates.

## C — Revenue infrastructure (P0)
- [ ] C01 Confirm initial sellable scope and feature entitlements; validate actual value versus free preview. OWNER approves selected launch offer and pricing, after comparison.
- [ ] C02 Map Stripe test-mode price IDs to server-side product catalog; authenticated Checkout Session creation, idempotency, customer ownership, no arbitrary price injection.
- [ ] C03 Implement signed raw-body webhook verification, replay window, event deduplication, retry/reconciliation and fail-closed fulfillment.
- [ ] C04 Implement subscription state, expiry, cancellation, refund/dispute and failed-payment handling; confirm policy for access changes.
- [ ] C05 Integrate Stripe Customer Portal and purchase/account history; authorized session creation.
- [ ] C06 Test checkout and fulfillment in Stripe sandbox including duplicate/out-of-order events, cancellation, refunds and failed payments. OWNER enters test secrets directly in secure platform, never in chat or repo.
- [ ] C07 Confirm real price IDs, tax setup, receipts, refunds and payout reconciliation; OWNER configures live secrets only after staging sign-off.

## D — Trust, risk and service operations (P0/P1)
- [ ] D01 Data inventory, purpose, processing locations and vendor assessment; maintain local-first receipt handling and no financial documents in logs.
- [ ] D02 Threat model, dependency/license review, vulnerability remediation, security headers, rate limits, input validation and penetration-oriented negative tests.
- [ ] D03 Draft privacy notice, terms/licence, refund/cancellation and product limitation disclosures; OWNER/professional reviews jurisdiction and approves final text.
- [ ] D04 Business registration, tax/GST/HST applicability and accounting setup; OWNER/professional decision, not assumed complete.
- [ ] D05 Backup/restore, deletion and incident-response runbooks; perform recovery drill and record evidence.
- [ ] D06 Customer support contact, ticket workflow, triage and response targets; establish operational capacity and owner-approved commitments.
- [ ] D07 Private operations view (accounts, payments, exceptions, support, system health) with authorization; no public customer records.
- [ ] D08 Consent-aware minimal usage metrics and operational alerts; test logging redaction, quota/budget alerts and failure recovery.

## E — Controlled beta and paid launch (P1)
- [ ] E01 Product-specific onboarding, sample workflows, knowledge base, accessibility and mobile/desktop QA; independent review of claims/methodology.
- [ ] E02 Staging deploy and smoke tests with production-like security; OWNER authorizes deployment binding and domain configuration when ready. No replacement of existing Worker before backup/rollback verification.
- [ ] E03 Free beta release after security/privacy checks; measure activation, time to first value, support demand and defects. OWNER confirms beta publication.
- [ ] E04 Pilot users and willingness-to-pay validation; OWNER approves target audience, recruitment and launch pricing; record real evidence (not fabricated reviews).
- [ ] E05 Verify full paid customer lifecycle in production, rollback, support readiness and release sign-off; OWNER authorizes live checkout and final cutover.
- [ ] E06 Launch limited paid cohort, reconcile first transactions, monitor errors/support and review retention; document go/no-go decision.

## Owner action queue
OWNER: both staging D1 UUID and matching Clerk development issuer/publishable key received. Owner ran staging installer and authorized STAGING; migration and deployment succeeded per terminal screenshot. Confirm regular Clerk session-token audience claim and verify staging HTTP endpoints and actual customer sign-in. The script preflights, verifies the database identity and requires explicit STAGING confirmation before any remote migration/deployment. No production or paid deployment. See commercial/STAGING.md. Request only precise non-secret identifiers or instructions for entering secrets securely, when the dependency is ready. Later: Stripe test/live configuration, business/legal approvals and launch approval. No paid service, public deployment or recurring expense is authorized by this register.

## Deferred until justified
Enterprise SSO, advanced multi-user hierarchy, server storage of raw receipts, mobile apps, paid LLMs, external accounting integrations, elaborate CRM/marketing automation. Do not count deferred work as launch blockers.
