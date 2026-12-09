# Security and privacy review — staging increment
Scope: source review of Worker routing, identity, account/entitlement queries, assessment/action persistence, Stripe signature/checkout, public build, customer UI, free tools and provider dependencies. Not a penetration test, regulatory assessment, dependency CVE clearance or production certification. Reviewed 2026-12-09.

| Finding | Existing evidence | Decision / remaining work |
|---|---|---|
| Account isolation | Signed short-lived JWT, bound issuer/audience/authorized party, parameterized account checks, write-time entitlement predicates | Synthetic negative cases pass; remote second-account verification pending |
| Payment boundary | Test-only key/price/subject checks; signed webhook, exact Stripe reconciliation, atomic fulfillment, refund hold | Actual sandbox completion and refund passed; real failure/cancellation/dispute/replay and subscription flows remain |
| Already-open paid views | Access checked on refresh and API; a refunded user could retain already-rendered content until navigation | Recheck paid access on focus/visibility, clear paid data on denied/unavailable access, manual refresh control. Cannot retract exported/downloaded data; foreground tabs without focus change may retain previously rendered content until a request or refresh |
| Static response hardening | API no-store/nosniff already; static policy absent | Add _headers for anti-framing, nosniff, referrer and unused hardware permissions, no-store/noindex on account shell; API equivalent baseline. Full script/connect CSP remains open until Clerk, CDN OCR/PDF and full guide are tested against allowlist; baseline is not full XSS protection |
| Privacy disclosure | Previous methodology incorrectly claimed all data local and no accounts | Updated staging-specific disclosure and account privacy link |
| Public assets | Explicit allowlist and local private-file probes | Remote staging probes and public repository/history secret review outstanding |
| Dependency provenance | jose pinned; full guide loads CDN Tailwind, React, Babel, Lucide; Clerk runtime major versions; AuditPilot CDN OCR/PDF | Review exact transitive versions, license notices and vulnerabilities; self-host/pin reviewed artifacts where feasible. No audit clearance claimed |
| Resource abuse | Bounded body size, capped assessments/actions, tester-only checkout | Request rate limits, registration abuse prevention, quota alarms and load tests outstanding |
| Session revocation | Signed JWT maximum age 120 seconds plus clock tolerance; membership and paid state rechecked | Managed-provider session revocation, MFA/recovery and tenant settings acceptance outstanding |
| Data lifecycle | Owner export and idempotent deletion request; refund preserves work | Formal retention/deletion review, provider processing locations, vendor agreements and actual deletion/restore drill outstanding |

Data inventory (staging only):
- Clerk: account identity, credentials handled by provider, sign-in/session and service metadata. Application stores issuer/subject linkage and memberships; no passwords.
- D1: account status, product catalogue, entitlement/payment identifiers and times, minimal event records, deletion-review requests, project names/control statuses, scores, action state/role/date/evidence reference. No raw evidence uploads.
- Stripe: test customer/session/payment/charge and financial metadata; app stores limited binding/amount/status, not card data.
- Browser: free assessment records and counters, receipt OCR/results and local workspaces, downloaded backups/reports; device/browser controls govern retention. No claim browser storage encrypted.
- External static dependencies: Clerk runtime, CDN guide scripts, OCR/PDF modules and model resources. Network metadata may be sent. Verify actual domains, data flows and processing locations before public release.
- No retention duration or region guaranteed. Owner needs approve policy, vendor review and jurisdiction-specific legal review. Fictional data only until then.

Acceptance: local Wrangler must apply asset headers and deny private paths; API tests confirm no-store and no permissive CORS; browser fixture simulates revocation and verifies paid UI cleared while records persist. Staging verification requires owner session. No payment/entitlement/schema mutation from this increment. Production remains unchanged.
