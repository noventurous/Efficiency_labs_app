# Security and privacy review — staging increment
Scope: source review of Worker routing, identity, account/entitlement queries, assessment/action persistence, Stripe signature/checkout, public build, customer UI, free tools and provider dependencies. Not a penetration test, regulatory assessment, dependency CVE clearance or production certification. Reviewed 2026-12-09.

| Finding | Existing evidence | Decision / remaining work |
|---|---|---|
| Account isolation | Signed short-lived JWT, bound issuer/audience/authorized party, parameterized account checks, write-time entitlement predicates | Synthetic negative cases pass; remote second-account verification pending |
| Payment boundary | Test-only key/price/subject checks; signed webhook, exact Stripe reconciliation, atomic fulfillment, refund hold | Actual sandbox completion and refund passed; real failure/cancellation/dispute/replay and subscription flows remain |
| Already-open paid views | Access checked on refresh and API; a refunded user could retain already-rendered content until navigation | Recheck paid access on focus/visibility, clear paid data on denied/unavailable access, manual refresh control. Cannot retract exported/downloaded data; foreground tabs without focus change may retain previously rendered content until a request or refresh |
| Static response hardening | API no-store/nosniff already; static policy absent | Add _headers for anti-framing, nosniff, referrer and unused hardware permissions, no-store/noindex on account shell; API equivalent baseline. Full script/connect CSP remains open until Clerk, CDN OCR/PDF and full guide are tested against allowlist; baseline is not full XSS protection |
| Privacy disclosure | Previous methodology incorrectly claimed all data local and no accounts | Updated staging-specific disclosure and account privacy link |
| Public assets | Explicit allowlist, local private-file probes and [local history review](#repository-and-release-secret-review) | Remote staging probes outstanding |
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

## Repository and release secret review

December 18 · D02. The checkout through bef5704 was complete for the locally available refs. Of 197 reachable commits, 192 added lines, four contained only removals and one had no file changes. [Gitleaks 8.30.1](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1) counted 192 commits using git mode with `--all --full-history -m`. Directory mode covered the 80-file combined output matched to the [6786b37 archive](ACCEPTANCE.md#december-18-pr-release-and-preview-incident). Verified the Linux x64 package against both release checksums and GitHub's digest, SHA-256 `551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`.

Both offline scans used built-in rules, full redaction and no inline allowances. Each returned one generic API key candidate. The same [economics calculation](../engine.js#L103) at 7d651d98 and in the release multiplies token volume by price to annualize cost. It contains only arithmetic and local variable names. No actionable credential finding. No exception added or report retained.

Coverage excludes untracked files, secret stores, unreachable or unfetched history, logs and credentials outside the detection rules. Reuse this evidence for unchanged inputs. Review later changes incrementally.

## Dependency and recovery increment (2026-12-09)
AuditPilot config pinned jsPDF 2.5.2. GitHub advisory GHSA-wfv2-pwc8-crg5 (CVE-2026-31938) covers versions through 4.2.0 for specific browser new-window output methods; the application uses save, not those overloads. Upgraded to 4.2.1, which upstream identifies as patched, and retained real synthetic PDF/OCR regression. No evidence of exploitation. Other historical fixes are included in the upgrade; not a blanket CVE clearance. Source: https://github.com/advisories/GHSA-wfv2-pwc8-crg5 and https://github.com/parallax/jsPDF/releases. Added high/critical npm audit gate for server package; this does not cover CDN packages. Remaining: pin/review browser dependencies and Clerk runtime, full dependency/license inventory, registry result review.

Recovery test uses only synthetic populated SQLite fixtures, takes an isolated backup, restores fresh database and checks full schema/rows, referential integrity and revoked entitlement. Actual D1 export/restore acceptance remains separate. Cloudflare D1 Time Travel restores in place and is destructive; never exercise it on the current staging or production database. Current documentation: https://developers.cloudflare.com/d1/reference/time-travel/ and https://developers.cloudflare.com/d1/best-practices/import-export-data/. No live restore permitted. Before actual recovery, isolate access, preserve current backup and reconcile payment events newer than the recovery point with Stripe; do not restore old paid access blindly. Owner approves retention and recovery targets before launch.

## Authenticated API resource limits (development increment)
Added provider-backed authenticated account limits, separate shared read/write buckets keyed by hashed verified issuer/subject (not URL, token, session or client-supplied account). Explicit `ACCOUNT_RATE_LIMIT_MODE=required` fails closed if binding unavailable or malformed. Existing unconfigured staging retains prior behavior until both bindings are deployed. Proposed staging configuration (not active):
```json
{
  "vars": {"ACCOUNT_RATE_LIMIT_MODE": "required"},
  "ratelimits": [
    {"name":"ACCOUNT_READ_LIMIT","namespace_id":"1001","simple":{"limit":120,"period":60}},
    {"name":"ACCOUNT_WRITE_LIMIT","namespace_id":"1002","simple":{"limit":30,"period":60}}
  ]
}
```
Merge into existing configuration; never replace other vars/bindings. Verify unused numeric namespace IDs for the account; thresholds are proposed, not owner-approved. No new dependency or database migration. 429 includes Retry-After: 60; configured failures produce 503. Stripe webhook and public health/config endpoints intentionally bypass customer buckets; protect public/unauthenticated traffic separately at the edge, without interfering with Stripe delivery. Provider limits are approximate per location; do not treat them as strict billing or global quotas. Verify availability/cost in current plan before enabling. Docs: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/. Synthetic tests cover token/session rotation, path changes, separate user and method buckets, denied mutations, missing/broken bindings and auth ordering; all five CI jobs passed (48356346321). Remote binding, threshold/load acceptance and public abuse controls outstanding.

See commercial/BROWSER_DEPENDENCIES.md for the browser package audit scope, separate CI gate, known exclusions and CSP migration sequence. No browser asset changes in this increment.

Compiled release integration CI passed (48476515799). Compiled guide only: new report-only CSP scoped to both clean and .html routes; local enforcement test and negative inline-script probe added. Existing inline styles and data/blob image exports retained. No remote reporting, no policy on other routes. New CI, remote staging observation and enforcement decision pending. Full-site CSP remains open.

Field Guide CSP local enforcement/negative probe and scoped Worker headers passed (48477513662). Added separate AuditPilot runtime candidate and sanitized synthetic network trace workflow; validation pending. No remote staging policy enforcement or AuditPilot runtime change.
