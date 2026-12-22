# Launch evidence register

COMMERCIALISATION.md defines A01–E06 and preserves historical evidence. The following register tracks dependencies and current scope. Local means tested but unpublished. Open includes partial implementation. Baseline B is 4e388389dbcf1248b7f1a2c27871818770ceace1. See BASELINE.md for test and run references. No production acceptance is implied.

## Launch decision

**Hold public release and paid sales.** Assurance Professional is the only launch offer. No release state has passed for this candidate. Keep the existing sites available. This is the authoritative execution register. [Original scope](../COMMERCIALISATION.md) and the [single owner queue](LAUNCH.md#owner-action-queue) remain linked. Read [AGENTS.md](../AGENTS.md) after any interruption.

### Execution checkpoint

2026-12-21 18:47 America/Edmonton. At the time of this entry, the latest fully verified remote `launch-policy-review` head was bcb9057068cc181a6cd2c0f6fa190cf66781cf27, 32 commits ahead of the prior remote 6786b3753c3d9e1529236c2253650bbc7395334d. The fast-forward pushes (acbb2ff, then documentation-only 1baa215, 06752f2, a421457, 7b8994b, 24d5002, 81b6947, eb489c1, 22c5344 and bcb9057) used no force, tags or merge; draft PR #2 remains open, draft and mergeable against unified-studio e9e2b0e9423dd2f73e630016443e916b55f23896, and main remains 6cbc30300ae2bfc59a14dab51b105edc1c60705d. At bcb9057 all five same-commit workflows passed (Studio 50927058232, Field Guide 50927058221, release 50927058195, AuditPilot 50927058210, browser 50927058398); release artifact cbcfda3c737c973c9329fd541b1e9e568a5d6108aff1b8aa3e1b0b762f500c8e verified all 79 files against PR merge checkout 7e6ae7d9cf8c670d76d843cbcc0f0539c6ab9dc7. Earlier heads' exact run IDs and digests remain in prior register revisions. No Workers Builds check appeared and no remote Cloudflare deployment was made before this entry.

### December 21 · acceptance-isolation correction and resource re-verification

2026-12-21 13:20 America/Edmonton. Read-only GET-only Cloudflare API inspection through the existing Wrangler OAuth session, one connected-account membership check, GitHub/remote checks and unauthenticated public HTTPS probes. No remote write, deployment, Access change, binding edit, migration, provider transaction or Stripe change.

- **Staging isolation corrected — verified.** GET deployments/settings show `efficiency-labs-staging` current deployment is version 23 (`3daf0256-c83f-4903-9fb4-4b8c5464c7d3`), deployed from the dashboard at 2026-12-21 18:12:55 UTC (12:12 America/Edmonton). Settings return only D1 binding `DB` (the staging database) with the existing assets, identity, operations and Stripe test configuration; the unexpected `ACCEPTANCE_DB` binding present in version 22 is absent. The custom domain remains `efficiencylabs.ca`. This closes the prior staging isolation defect; preserve the configuration and do not recreate either database.
- **Reported acceptance configuration and existing private Access application — verification failed on account visibility.** The owner reconfirmed the existing acceptance configuration and private Access application. Read-only GET in the only connected Cloudflare account (workers.dev subdomain `elefficiencylabs`) lists four Workers only, with no `efficiency-labs-acceptance`; zero Access applications (`total_count: 0`), zero identity providers and zero Pages projects; no custom Worker routes on the zone; and custom domains remain `efficiencylabs.ca` → `efficiency-labs-staging` and `auditpilot.efficiencylabs.ca` → `patient-rice-ad16`. A control GET for a random Access application id returns HTTP 404 with `access.api.error.unknown_application`, confirming that existing applications would be distinguishable. Unauthenticated HTTPS GETs to `/`, `/customer`, `/api/config` and `/assets/app.js` on `efficiency-labs-acceptance.elefficiencylabs.workers.dev` return plain HTTP 404 text/plain with no Access redirect or challenge. The ignored local `wrangler.acceptance.json` remains the safe disabled baseline (`workers_dev=false`, `preview_urls=false`, `routes=[]`, accounts/operations off) and lacks `APP_ORIGIN`, the development Clerk pair, Access issuer/audience, operator subject and deployment authority. The [later account reconciliation](#december-21--access-application-account-discrepancy) confirms the authorized 200-empty list with controls and some Access/zone reads returning 403; identify or connect the account/team containing the existing application for read-only verification without recreating or reconfiguring it, and do not recreate the acceptance D1 or replay migrations. No acceptance configuration, deployment, fixtures or record writes are authorized.
- **Remote, production origin and queue.** At the 13:20 checkpoint, remote `launch-policy-review` and PR #2 head were `06752f2b3373432c4a7205db94002ad876eaf248` with nine successful same-commit checks and verified release artifact 17472406138; later documentation-only pushes through `7b8994b` are recorded in the execution checkpoint above. Main remains `6cbc3030`. Public `https://efficiencylabs.ca/api/health` returns 200 and `/api/config` returns 503 `identity_not_configured`, matching the staging-configured origin; no production Worker deployment is present. The [owner queue](LAUNCH.md#owner-action-queue) removes the completed staging-binding removal and preview toggle and retains the now-verified Access application account discrepancy without requesting repeated setup, plus outstanding approvals.

### December 21 · Access application account discrepancy

2026-12-21 13:42 America/Edmonton. E02. Read-only Cloudflare GET reconciliation after the owner reconfirmed the existing private Access application configuration. No provider write, token change, account switch, Access change, deployment, payment or AOS access occurred.

- **Owner reconfirmation and queue.** The owner reconfirmed the existing Access application configuration. Do not ask for renewed setup, recreation or a new application. Acceptance D1 remains independently verified (12 migrations, safety marker, zero records); do not recreate or migrate it again. The [owner queue](LAUNCH.md#owner-action-queue) is updated to remove the repeated create/setup instruction.
- **Connected Cloudflare account.** The existing Wrangler OAuth session lists one standard account, one accepted membership and the single zone `efficiencylabs.ca` with workers.dev subdomain `elefficiencylabs`. The authenticated user's sole organization membership carries Super Administrator privileges including `#access:read` and `#access:edit`. Four Workers are listed (`efficiency-labs-app`, `efficiency-labs-staging`, `elabs`, `patient-rice-ad16`); no `efficiency-labs-acceptance` Worker exists. All 18 local `wrangler-account.json` caches refer to this same account, and no alternate account, team domain or dashboard session was found in local records.
- **Account-level Access list is empty, with controls.** `GET /accounts/{id}/access/apps` returns HTTP 200, `success: true`, `total_count: 0` (including pagination and `search` variants). A bogus account ID returns HTTP 403 `Authentication error`, and a random application ID under the real account returns HTTP 404 `access.api.error.unknown_application`; the real account response is therefore an authorized account-scoped empty list, not a lookup failure. Identity providers, policies and service tokens also return zero. Groups, organizations, keys, other Access resources and zone-level Access endpoints return HTTP 403 `Authentication error` with this OAuth session; its scopes omit Access/Zero Trust, and Workers Builds reads also return 403. The OAuth bearer is not a user API token. Those 403 limitations are recorded separately and are not treated as proof of absence. Expired or invalid local API token candidates were not used.
- **Exact hostname remains public 404.** Unauthenticated GETs to `https://efficiency-labs-acceptance.elefficiencylabs.workers.dev` return plain HTTP 404 `text/plain` with no redirect or Access challenge for `/`, `/customer`, `/api/config` and `/assets/app.js`. Acceptance protection is therefore not verified.
- **Established discrepancy.** The sole connected account reports zero account-level Access applications and has no acceptance Worker, so the owner-reconfirmed existing application is not visible through this session. The discrepancy is an account/team/location or zone-scope visibility mismatch: the application may be in a different Cloudflare account or Zero Trust team, be zone-scoped while the zone-level Access read is denied, or not be saved in this account. No conclusion beyond visibility is made. The only owner action is to identify or connect the Cloudflare account/Zero Trust team containing the existing application for read-only verification; do not recreate or reconfigure it and do not send credentials in chat. Acceptance configuration, deployment, fixtures and record writes remain unauthorized.
- **Independent local readiness unchanged.** `wrangler.acceptance.json` still holds the safe disabled baseline (`workers_dev=false`, `preview_urls=false`, `routes=[]`, accounts/operations off) and lacks `APP_ORIGIN`, the development Clerk pair, Access issuer/audience, operator subject and deployment authority. Unchanged local synthetic suites were rerun with no provider contact: `npm test --prefix commercial`, `node commercial/test-stripe-signature.mjs`, `node --experimental-sqlite commercial/test-live-pilot.mjs`, `python3 commercial/test_schema.py`, `python3 scripts/test_build_preview.py` and `python3 -I scripts/test_d1_recovery.py` all passed (D1 recovery 9.5 seconds from import; identical exports, integrity, foreign keys, workspace records, isolation and refund denial). These preserve the local candidate and commercial/recovery readiness; they do not substitute for live provider or acceptance verification.
- **Follow-up push and verification.** Documentation-only commit `7b8994b1f14934b8a0e9f42eab986d38149449f2` was fast-forward pushed to `launch-policy-review`; all five same-commit workflows passed (runs 50883939912, 50883940177, 50883939971, 50883940172, 50883939967). PR #2 remains open, draft and mergeable at that head against `unified-studio`; release artifact 17474710218 (`sha256:34cb2cde1cbf15931959be77a01e8995516ffae50cfa22ae90dad3440476e5c7`) verified all 79 files against PR merge checkout `ae3d8a08d5c94264ccfdd62f35de4ce28f77bb99`. No Workers Builds check appeared, no remote build occurred and no Cloudflare deployment or provider write was made.

### December 21 · acceptance Worker preparation and Zero Trust team

2026-12-21 14:44 America/Edmonton. E02. The owner supplied the full Zero Trust team domain. Public read-only endpoint checks, a local Wrangler dry-run and local runtime checks. No provider write, deployment, Access/DNS change, database operation or staging change. The team origin is kept only in the ignored private configuration, not this register.

- **Team origin is live.** The supplied team origin returns HTTP 200, and its `/cdn-cgi/access/certs` endpoint returns two RS256 signing keys. A non-existent team control returned HTTP 404 from the certs endpoint. Public certificate data carries no account identifier, so which Cloudflare account owns the team is not established from outside.
- **Application mapping remains unobservable.** The team's login route for the exact acceptance hostname, with and without a redirect URL, returned HTTP 404 "Unable to find your Access application"; other project hostnames behaved the same. The connected account's account-level Access application list remains HTTP 200 empty, and zone-level Access reads return 403 under the current OAuth scopes. An application's AUD tag cannot be derived from the team origin. Until the application is visible or its AUD is supplied from its dashboard overview, edge protection cannot be claimed or verified.
- **Local preparation (ignored, not deployment-ready).** `wrangler.acceptance.json` now holds `APP_ORIGIN=https://efficiency-labs-acceptance.elefficiencylabs.workers.dev`, the verified team origin as `ACCEPTANCE_ACCESS_ISSUER`, the existing development Clerk issuer and matching publishable key, and retains `DEPLOYMENT_MODE=staging`, accounts and operations off, `workers_dev=false`, `preview_urls=false`, `routes=[]`, only `ACCEPTANCE_DB`, observability off and the two rate-limit bindings. `ACCEPTANCE_ACCESS_AUDIENCE` is deliberately unset until the application is verified. `npx wrangler deploy --dry-run --config wrangler.acceptance.json` compiled the Worker and assets with no upload.
- **Local denial checks.** Under local `wrangler dev`, the exact hostname returned 503 while AUD was unset (origin matched, AUD gate failed closed). With a synthetic local-only AUD, missing, malformed and bogus assertions returned 403 on `/`, `/customer.html`, `/api/config` and `/assets/app.js`, and a non-matching hostname returned 403. Responses were empty with `cache-control: private, no-store`. This confirms the wrapper's denial ordering locally; it does not establish edge Access enforcement.
- **Configuration preflight.** `scripts/check_acceptance_config.py` validates a private acceptance configuration without printing any value: exact Worker and entry point, safe baseline (workers.dev and preview URLs disabled, no routes), only `ACCEPTANCE_DB` plus assets and the two rate limits, acceptance-only variable names, no payment/live/secret/retention variables, staging mode, exact origin and team issuer formats, 64-hex AUD, matching development Clerk pair, and accounts/operations only in an explicitly requested fixture session. The real private configuration passes all 18 baseline checks; with `--deployment` it correctly fails only on `workers.dev` and the missing AUD. `scripts/test_acceptance_config.py` covers baseline, deployment and fixture states plus rejection of a customer origin, staging D1, extra bindings, payment variables, an invalid AUD and a mismatched Clerk key. The test runs in the consolidated workflow; no value is printed.
- **Exact deployment authorization required.** (1) Confirm the Access application for the exact hostname with an Allow policy limited to approved testers and supply its AUD tag; the issuer is known. (2) Authorize enabling `workers_dev`, currently false, because the intended hostname cannot serve traffic otherwise; Access is then the only edge protection. (3) Authorize `npx wrangler deploy --config wrangler.acceptance.json`, which would create the `efficiency-labs-acceptance` Worker, upload the tested asset set, bind `ACCEPTANCE_DB` and both rate-limit namespaces, with no route or custom domain. Accounts, operations and fixtures stay off until separately approved. The staging Worker and both databases remain untouched.

- **AUD supplied; edge Access still unverified.** The owner supplied the application's AUD tag on December 21. It is stored only in the ignored private configuration and is never written to this register, source or logs. `scripts/check_acceptance_config.py` now passes all 19 baseline checks; `--deployment` fails only on `workers.dev`. The team login route for the exact hostname still returns 404 "Unable to find your Access application", so edge Access protection remains unverified and is not claimed.
- **Route-free deployment alternative prepared instead of exposure.** Because edge Access cannot be verified, the public-address plan is not used. The ignored configuration keeps `workers_dev=false`, `preview_urls=false` and `routes=[]`, so `npx wrangler deploy --config wrangler.acceptance.json` would create only the dedicated `efficiency-labs-acceptance` Worker with the tested assets, `ACCEPTANCE_DB` and both rate limits, with no public address. A dry run compiled the Worker and assets with no upload. After any deployment, read-only API checks would confirm the bindings, the disabled subdomain and disabled preview URLs. Enabling any public address or Access exposure needs a separate explicit authorization.
- **Fail-closed JWT protection verified with the exact private configuration.** Local `wrangler dev` returned 403 with empty bodies for `/`, `/customer.html`, `/api/config` and `/assets/app.js` on the exact hostname without a token, for a bogus signed assertion and for a non-matching hostname. No configuration value was printed. This is local wrapper behavior, not edge Access enforcement.
- **Wrangler credential expired; remote actions blocked.** The local OAuth access token expired at 20:14 UTC, and `wrangler whoami` returned HTTP 9109 "Invalid access token" without a successful refresh. Remote deployment, the production D1 presence inventory and any provider read are therefore blocked until the owner re-authenticates Wrangler interactively or installs a scoped token privately. No credential was requested, used or printed.
- **Release candidate verified.** PR #2 at 8045a0f remains open, draft and mergeable (merge checkout 358df9bf); release artifact 17491335419 matched its GitHub digest `sha256:cc4f452f0a279b3fc883eb1b08c15d1b3701b0d47a40d4566da27652a8f8e478` and all 79 files verified against the merge checkout with the current local `dist`.


### December 21 · production recovery drill preparation

2026-12-21 America/Edmonton. D05. The owner authorized the two read-only inventory checks and preparation of a protected backup and isolated local drill for the paused `efficiency-labs-production` database, with no remote restore, production migration, additional expense or customer-data change. No data was exported.

- **Inventory prepared but blocked.** The two exact SELECTs in [the recovery runbook](RECOVERY.md#proposed-read-only-inventory) require a provider read. The local Wrangler OAuth token expired at 20:14 UTC and returned HTTP 9109, so neither check ran; they will run after private re-authentication. Exports, retries and migrations remain excluded.
- **Drill plan presented for approval.** [The prepared plan](RECOVERY.md#prepared-production-drill-for-approval-2026-12-21) covers the source and recovery point, an isolated local D1 target, `verify_recovery.py --paused-production` pass criteria, the last verified unbound rollback state, timing targets and the owner decisions for RPO/RTO and data-loss tolerance.
- **Encrypted storage needs a decision.** No encrypted filesystem, LUKS, `cryptsetup`, `age` or GPG key exists locally, and the root disk is plain ext4 with active swap. The proposed fallback is a 0700 directory outside the repository with every artifact at rest GPG AES-256 symmetric-encrypted under an owner-held passphrase, plaintext only transiently during import and verification, and best-effort overwrite plus crypto-shredding disposal; SSD wear levelling means physical erasure is not guaranteed. The owner may instead provide an encrypted volume or defer.
- **Rollback position.** Last verified: no production Worker is bound to the production database. The drill changes no service state, so no rollback is expected; the unbound state is preserved and will be re-verified before any export.



### December 22 · production Worker deployment and apex cutover

2026-12-22 America/Edmonton. Owner-authorized production deployment to efficiencylabs.ca with live sales disabled, production Clerk and the existing production D1, and no Access restriction on the public site. No live transaction, expense, migration or AOS work.

- **Production identity verified locally first.** With a disposable local D1 seeded from the 12 migrations and the production marker (dummy database ID, no remote access), the production Worker returned `/api/config` HTTP 200 with `enabled:true`, `mode:production` and the production Clerk issuer; the production Host was accepted (HTTP 401 authentication required) while another Host was rejected (403 `origin_denied`); `/` served 200. A dry run compiled the production bundle.
- **Production Worker deployed inert.** `efficiency-labs-production` was created with only the production D1 `DB`, assets, both rate limits and the production identity variables; no secrets, `STRIPE_LIVE_ENABLED=false`, `STRIPE_LIVE_WEBHOOKS_ENABLED=false`, `workers_dev=false`, preview URLs false.
- **Apex cutover.** The efficiencylabs.ca custom domain was moved from `efficiency-labs-staging` to `efficiency-labs-production`. The detach returned HTTP 204 and a script mistakenly treated the empty body as failure, so the apex was briefly detached before being reattached with `PUT`; the outage was short and production now serves the apex. `auditpilot.efficiencylabs.ca` remains on `patient-rice-ad16`. The staging Worker's code and settings are preserved; only its custom-domain attachment moved.
- **Public verification.** `https://efficiencylabs.ca` returns 200 for `/`; `/api/config` returns production mode with the production Clerk issuer and a live publishable key; `/api/health` returns 200 with commerce disabled; `/api/accounts` returns 401 without a session; clean-URL redirects (`/customer.html` → `/customer`, etc.) resolve 200. No Access redirect appears on the public site.
- **Live Stripe webhook enabled and partially verified.** The owner created the three-event live endpoint and installed its signing secret. The owner installed the restricted live key with seven permissions. An unsigned POST now returns HTTP 400 `invalid_signature` (as does a bogus signature), while GET returns 403 `webhook_denied`; the configuration gate therefore passes, but a positively signed event, live API connectivity, catalogue compatibility and portal retrieval remain unverified from this session. The portal path additionally requires the installed cohort to include the operator's subject. `STRIPE_LIVE_ENABLED=false`, so live checkout is disabled; live `/api/health` reports commerce restricted. The restricted-key-compatible release is deployed with the webhook secret preserved and the catalogue price/product identifiers configured privately. Remaining private values: `STRIPE_LIVE_SECRET_KEY`, `STRIPE_LIVE_PORTAL_CONFIGURATION`, `STRIPE_LIVE_COHORT` and `APPROVED_PILOT_SELLER`. Existing Stripe destinations were not touched.
- **Publication check.** The production policies page includes the 14-day refund window, Privacy Officer contact, CAD 149 price, support contact and retention text. It has no GST/HST disclosure, which remains part of the unresolved tax determination.
- **Operational decisions.** Sarah is primary operator; pause new sales when unavailable. RTO/RPO 24 hours. Existing free monitoring only, with the existing support inbox as the proposed monitoring recipient.

2026-12-21 America/Edmonton. Owner decisions recorded; no provider write, deployment, export or payment occurred.

### December 21 · owner decisions and renewed-authentication discrepancy

- **Acceptance:** the owner authorized the route-free deployment of `efficiency-labs-acceptance` and post-deployment read-only verification, keeping `workers_dev=false`, `preview_urls=false`, `routes=[]`, accounts and operations disabled.
- **Recovery:** approved RTO and RPO are 24 hours subject to payment reconciliation; the recovery point is drill commencement; zero differences are required between the exported snapshot and restored copy; the verification criteria and the unbound production state are accepted. Protected storage is established and synthetic-tested ([recovery plan](RECOVERY.md#prepared-production-drill-for-approval-2026-12-21)); the GPG passphrase must be owner-supplied.
- **Operations:** Sarah is primary operator; pause new sales when unavailable; use existing free monitoring capabilities only.
- **Stripe:** the owner confirmed payout settings, billing portal, receipts, public details, the live product and price, four active legacy payment links and the existing Base44 webhook; international payment configuration is preserved. Applicable jurisdiction requirements remain to verify.
- **Municipal:** the owner evidences an existing Class 1 permit and provisionally assumes approval for development planning; Business ID and permit ownership remain unverified. This is not municipal, tax or legal clearance.
- **Authentication discrepancy resolved.** The renewed OAuth session was initially still rejected (HTTP 9109) because a stale `CLOUDFLARE_API_TOKEN` environment override took precedence. With that override unset, `wrangler whoami` succeeds on the renewed token; no authentication was repeated. The authorized inventory reads and route-free deployment then proceeded.

### December 21 · local accessibility review increment

2026-12-21 America/Edmonton. E01. A local Playwright audit of the public pages in `dist` at 390 and 1280 pixels found and corrected defects on `readiness.html` and `demo.html`. No remote change or deployment.

- `readiness.html`: gate headings were `h3` under an `h1` (skipping `h2`) and criteria were `h4`; gates are now `h2` and criteria `h3` with unchanged classes. The active amber score button used white text on amber-600 (3.19:1); it now uses the existing dark ink `#181A1F` (about 5.6:1). The visually hidden clipboard fallback textarea was `aria-hidden` and focusable; it now has an accessible label and `tabindex="-1"`.
- `demo.html`: the action title, description, explainer and dynamic sandbox-variable inputs had unassociated labels; matching `id`/`htmlFor` pairs now give each control an accessible name.
- Regression coverage added to `static-styles.test.cjs`: accessible names for demo and readiness controls, no heading-level skip, no `aria-hidden` clipboard fallback, and dark text on the amber score state at both widths.
- Local checks passed: `node commercial/guide-build/static-css.mjs` (both stylesheets unchanged), `python3 scripts/check_browser_dependencies.py`, `python3 scripts/test_build_preview.py` and `node static-styles.test.cjs`.
- Remaining local findings, unchanged: `field-guide-full.html` has an inline "Implementation library" link at about 2.49:1 and is hash-locked to the approved guide source, so a fix needs a reviewed guide candidate; `demo.html` still has low-contrast theme text (white on lively-500 at 2.54:1 and taupe-500 captions), which is a design change. The internal `dailyspark.html` page is outside the public allowlist and was not changed.

### December 21 · preview-exclusion authorization outcome

2026-12-21 12:26 America/Edmonton. P01. The owner authorized the single PATCH of `{"auto_build":false}` for the existing `launch-policy-review` preview on `efficiency-labs-staging`, conditioned on verifying the account, Worker and preview identifiers and reading back. Read-only Cloudflare GETs confirmed one account and the `efficiency-labs-staging` Worker with its tag. The three Workers Builds reads (`/builds/workers/{worker_tag}`, `/triggers`, `/previews`) returned HTTP 403 with the refreshed Wrangler OAuth session, whose scopes lack Workers Builds Configuration. The preview identifier could not be verified, so the authorized PATCH was not sent; no build or deployment was triggered and no setting changed. The endpoint, body and required token permissions were confirmed against Cloudflare documentation. P01 stays open pending a dashboard toggle or a user-owned token with Workers Builds Configuration: Edit and Workers Scripts: Read; recheck triggers and previews before any push. See [the infrastructure record](INFRASTRUCTURE.md#december-21-preview-exclusion-authorization-outcome).

**Later update.** The owner then visually confirmed the dashboard state described in the next section. That owner visual evidence clears P01; the 403 API reads, token troubleshooting and the unsent PATCH remain historical and are not repeated.

### December 21 · preview exclusion confirmed and push verified

2026-12-21 13:10 America/Edmonton. P01. The owner visually confirmed in the Cloudflare dashboard that automatic builds are disabled for the existing `launch-policy-review` preview on `efficiency-labs-staging` ("Automatic builds are disabled for this Preview"). This is accepted as owner visual dashboard evidence, not Workers Builds API readback: the API endpoints still returned HTTP 403 and token/scope troubleshooting was discontinued. No PATCH was sent and no setting was changed by engineering.

- **Pre-push safety recheck.** All seven `.github/workflows/*.yml` files were inspected; none deploys or targets `launch-policy-review`, and only pull-request checks run on this branch. Remote branch tips and draft PR #2 were unchanged from the previous checkpoint. The December 17 GET records remain the last API evidence for `patient-rice-ad16` and `efficiency-labs-app`; no reconnection or branch recreation was observed.
- **Fast-forward push.** The 23 existing local commits were pushed unchanged to `refs/heads/launch-policy-review`, moving remote from 6786b3753c3d9e1529236c2253650bbc7395334d to acbb2ff334e35d9112eac99a1de27d1495cae4a7. No force, tag or merge was used; `git ls-remote` confirmed the remote SHA. Draft PR #2 remains open/draft/mergeable against unified-studio e9e2b0e9423dd2f73e630016443e916b55f23896.
- **Same-commit CI.** All nine jobs across five workflows passed at acbb2ff: Studio quality gates 50876441912 (core-and-browser, full-guide, auditpilot-media, commercial-foundation, local-worker); Field Guide compiled candidate 50876441917 (compile-and-test); AuditPilot runtime dependency candidate 50876441949 (media-provenance); consolidated launch candidate 50876441951 (release); browser dependency review 50876442070 (browser-advisories). No Workers Builds check appeared, consistent with the owner-confirmed exclusion.
- **Release artifact.** Artifact 17470628436 (`launch-candidate`, 14,686,870 bytes) had GitHub digest `sha256:c12aa9f8dcabe3f75b20eefdfc1fb85f5ce231026aa5e0e9d4a42e8e83b9c8a5`; the downloaded ZIP matched and `python3 scripts/verify_release.py /tmp/opencode/launch-candidate-acbb2ff.zip dist de996e1212a55c94ad4d76058a504e55fa0d1aab` verified all 79 files.
- **Local candidate checks.** Before pushing, the combined local candidate passed `test_build_preview.py`, `candidate-network.test.cjs` (17 pages, zero external requests), `static-styles.test.cjs` (390/1280 px), `policy-browser.test.cjs`, `guide-browser.test.cjs` (CSP enforced), `auditpilot-media.test.cjs` (local PDF/OCR, CSP enforced), `check_browser_dependencies.py`, `test_publishing.py`, `npm test --prefix commercial`, `test-live-pilot.mjs`, `test-stripe-signature.mjs`, `test-subscription-policy.mjs` and `test_schema.py`; both tracked lockfile hashes matched approved evidence. No code was changed before the push.

### December 21 · acceptance data, production identity and live offer

2026-12-21 10:55 America/Edmonton. Reconciles the checklist against owner-reported completed work. No production deploy, provider write, external message, expenditure, live payment or acceptance activation was performed. Owner reports are kept distinct from agent-verified evidence.

- **Acceptance database prepared — owner report.** `efficiency-labs-acceptance` exists, all 12 acceptance migrations (0001–0012) were successfully applied, and the acceptance safety marker was installed and verified. Do not recreate the database, replay the migrations or reapply `acceptance-only.sql`. The ignored local `wrangler.acceptance.json` now carries the acceptance database ID while retaining the safe disabled baseline (`workers_dev=false`, `preview_urls=false`, `routes=[]`, `ACCOUNTS_ENABLED=false`, `OPERATIONS_ENABLED=false`). It is not deployment-ready: `APP_ORIGIN`, the development Clerk pair, Access issuer/audience, operator subject and deployment authority remain unset. No acceptance Worker, Access application or deployment is verified.
- **Local production-pilot synthetic tests — agent re-run.** `npm test --prefix commercial` passed (API, membership, retention, support and recovery fixtures). `node --experimental-sqlite commercial/test-live-pilot.mjs`, `node commercial/test-stripe-signature.mjs`, `python3 commercial/test_schema.py` and `python3 scripts/test_build_preview.py` passed. `python3 -I scripts/test_d1_recovery.py` passed in 9.8 seconds with identical exports, integrity, foreign keys, workspace records, isolation and refund denial. All fixtures were synthetic and no provider was contacted.
- **Production Clerk — owner report.** Production Clerk keys are configured and production login is confirmed. Earlier `identity_not_configured` evidence and the development-origin finding are historical. Production Worker version, deployment mode boundaries, rate-limit bindings, session controls, CSP and full acceptance remain unverified locally; keep staging and production credentials separated.
- **Live Stripe offer — owner visual confirmation.** The live Assurance Professional product and matching CAD 149 one-time price are visually verified in the live account. This establishes catalogue presence only. Live API checks for active/live state, matching IDs, `type=one_time`, `currency=cad`, `unit_amount=14900`, `tax_behavior`, default settings and eligible jurisdictions, plus webhook destinations, receipts, portal and payouts, remain open. The four standalone AuditPilot links also remain open. Do not change tax treatment, activate sales or repeat the visual check.
- **Commercial scope confirmed.** Assurance Professional alone is the paid offer: CAD 149 once for 12 months, no automatic renewal. Free assessments, educational and diagnostic tools and the AuditPilot free preview remain unchanged.

**Next independent gates.** P01 is cleared by the owner's visual confirmation that automatic builds are disabled for only the existing `launch-policy-review` preview on `efficiency-labs-staging`; preserve the exclusion and recheck the dashboard before any future development push. The unexpected `ACCEPTANCE_DB` binding was removed in verified staging version 23. The owner reconfirmed the existing acceptance configuration and private Access application, but the [account reconciliation](#december-21--access-application-account-discrepancy) confirms the sole connected account reports zero account-level Access applications and no acceptance Worker and the exact hostname returns plain 404; identify or connect the account/team containing the existing application for read-only verification without repeating setup. Once the existing application is visible and verified, E02 still requires explicit authorization for isolated acceptance Worker deployment, fixtures and record writes. No acceptance deployment is authorized now. D05's protected recovery drill and the migration 0009–0012 review for production remain open.

### December 21 · private Access and isolation verification

2026-12-21 America/Edmonton. Independent GET-only Cloudflare API inspection, one read-only SELECT on only the dedicated acceptance database, public HTTPS probes and local synthetic validation. No deployment, binding change, migration, Access change, provider write or retention activation was performed.

- **No Access application or acceptance Worker found (at this earlier checkpoint; report rechecked in the next section).** The Cloudflare account accessible through existing Wrangler OAuth listed four Workers (`efficiency-labs-app`, `efficiency-labs-staging`, `elabs`, `patient-rice-ad16`); no `efficiency-labs-acceptance` Worker exists. GET `/accounts/{id}/access/apps` returned zero applications (`total_count: 0`); some Zero Trust endpoints and the Workers Builds endpoints returned 403 with this OAuth scope, so that limitation is recorded. Independently, unauthenticated public GETs to `https://efficiency-labs-acceptance.elefficiencylabs.workers.dev` returned plain HTTP 404 for `/`, `/customer`, `/policies`, `/api/health`, `/api/config`, `/checkout` and `/assets/does-not-exist`, with no Access redirect or challenge. The owner-reported amended Access policy is not verified and the exact hostname is not protected. Do not create a second application; see [the later re-verification](#december-21--acceptance-isolation-correction-and-resource-re-verification).
- **Acceptance database independently verified.** GET database metadata matched the ignored local `wrangler.acceptance.json` target (`efficiency-labs-acceptance`, 18 tables, read replication disabled). One read-only SELECT on only that database returned 12 migrations in order (0001–0012), one `acceptance_fixture` marker row with worker `efficiency-labs-acceptance` and phase `empty`, all seven acceptance guard triggers, zero `deployment_boundary` rows, five products with zero enabled, and zero rows across accounts, identities, memberships, billing, checkout, orders, holds, entitlements, payment events, assurance snapshots/actions, privacy and retention tables. This independently confirms the owner-reported prepared database without recreating, migrating or writing it.
- **Isolation defect on customer-facing staging Worker (historical; corrected in version 23).** GET settings and version metadata at this earlier checkpoint showed `efficiency-labs-staging` version 22 (`73009d36-a64b-4e88-b615-7598e374b6e5`) had an unexpected D1 binding `ACCEPTANCE_DB` pointing to the acceptance database, deployed from the dashboard on 2026-12-20 16:19 UTC; prior version 21 (`4ccd78bf`) did not have it. The [later re-verification](#december-21--acceptance-isolation-correction-and-resource-re-verification) confirms version 23 (`3daf0256`) deployed 2026-12-21 18:12:55 UTC removed that binding, leaving only staging `DB`. Preserve the corrected configuration.
- **Public production origin.** Unauthenticated probes to `https://efficiencylabs.ca` returned 200 for `/`, `/customer` and `/methodology`, 200 `/api/health` with `commerce: disabled`, 503 `identity_not_configured` for `/api/config`, and 404 for `/policies`. This verifies the deployed public behavior remains staging-configured despite the owner-reported production Clerk key/login confirmation; E05/D02 remain open.
- **Local candidate validation at b8d9b8d.** Synthetic-only local suites passed: `npm test --prefix commercial`; `node --experimental-sqlite commercial/test-live-pilot.mjs`; `node commercial/test-stripe-signature.mjs`; `node commercial/test-subscription-policy.mjs`; `python3 commercial/test_schema.py`; `python3 scripts/test_build_preview.py`; `node --check` on `customer.js`, `commercial/worker.mjs`, `commercial/acceptance-worker.mjs` and `commercial/test-api.mjs`; and `python3 -I scripts/test_d1_recovery.py` (9.1s from import to verification, identical exports, integrity, foreign keys, workspaces, isolation and refund denial). Migration 0009–0012 SHA-256 values matched the [production migration review](LAUNCH_OPERATIONS.md#production-migration-review). GitHub draft PR #2 remains open/mergeable at remote head `6786b375`; the remote check list includes one failed `Workers Builds: efficiency-labs-staging` check from the earlier preview. Local branch is ahead with no push.
- **Commercial preparation draft.** Added [private commercial preparation](COMMERCIAL_PREP.md) covering positioning, onboarding, demo scenarios, FAQ, marketing copy, buyer profiles, launch-communication drafts and candidate acquisition experiments for handoff into the existing Efficiency Labs AOS workstream. It is not published; AOS implementation and data were not modified.

### December 19 · restored workspace and payment integrity

B05, B06, B08, C04, C06, D05 and D07. The existing mismatch fixture returned one operator exception but still granted access when a refunded entitlement was incorrectly restored as active. The membership view omitted the payment source and hold. Local 12c5dcb now requires a production Professional payment grant with the original account, billing customer, Checkout Session, intent, fulfillment date and full 12-month term and no hold. This applies inside snapshot and task reads and writes. An unmatched active grant blocks another checkout and appears in reconciliation. The owner privacy export remains available separately. No schema or record change on any external service.

Local API and simulated pilot suites passed. The changed pilot cases exercised saving and fetching an assessment and task, normal expiry with export, denied edits, a missing term, an unmatched grant, refund hold denial and operator counts. The false grant was reproduced before correction. Staging and isolated fixture permissions remain distinct from live-mode rules.

At 02323d2 `python3 -I scripts/test_d1_recovery.py` passed with two synthetic owners on local Wrangler 4.171.0. Initial Node execution forced ES module evaluation onto Wrangler's CommonJS worker and failed before export. Dynamic import corrected the launcher. The time from import through verification was **12.9 seconds**. The active owner retrieved the saved assessment and related task through the application and export. The refunded owner received denial on both paid endpoints and the other owner's export, with the revoked grant preserved in their own export. The paused checkout returned 503. Both exports were identical with integrity, foreign keys and hold checks passing. [Procedure and limits](RECOVERY.md#local-application-rehearsal). No provider or real customer acceptance.

### December 19 · payment exceptions and checkout recovery

C02–C06 and E01. In the simulated pilot a signed refund during a sales pause left access **allowed** after removal of the PaymentIntent order field. The previous lookup treated missing [editable metadata](https://docs.stripe.com/metadata) as an unrelated event. Local 03841f2 now uses the unique, immutable payment intent on the fulfilled order first. Early holds still require metadata and an independent match to the bound Checkout Session. The charge and receipt checks require the right customer, mode, currency and [full capture](https://docs.stripe.com/api/charges/object). The [portal](https://docs.stripe.com/api/customer_portal/configurations/object) rejects profile and payment-method editing in addition to subscription changes and shareable login.

The original one-hour deadline remains fixed. An unbound reservation with 30 minutes or less left needs review because Stripe requires [at least 30 minutes for creation](https://docs.stripe.com/api/checkout/sessions/create). Leaving checkout is not proof of payment or of session expiry. Only the original still-open unpaid session can resume. No automatic replacement or new commercial policy. The local browser at bb9de84 keeps refresh and support available on a failed billing lookup, distinguishes payment time from reservation time and explains when to avoid another payment.

Passed locally with synthetic data only. `node commercial/test-live-pilot.mjs` reproduced the access failure before the fix and passed afterward with missing metadata, undercapture, wrong customer or mode, early dispute, delayed completion, expiry, cancellation, failed events and sales pause. `node commercial/test-api.mjs` verified a single original session, unsafe portal rejection, immutable term, held refund and replay. `node --check customer.js` and `node customer-browser.test.cjs` covered the revised account behaviour. No provider transaction, external notification or live acceptance. Existing sandbox evidence stands.

P01. At 12:49 America/Edmonton the three remote branch tips, draft PR head, nine successful GitHub jobs and failed preview matched the previous checkpoint. Cloudflare still returned automatic launch-policy-review previews on the customer Worker. The other two development exclusions remained in place. No push, retry, trigger change or deployment.

### December 18 · customer deployment and identity

D02, E01, B05, C02 and C07. Production GET /api/config returned 503 identity_not_configured on efficiencylabs.ca. Version 4ccd78bf expects the staging Worker URL and has a paired development issuer and test key. The separate private Clerk pass remains valid for those development checks. Changing APP_ORIGIN alone risks opening the staging database to public sign-in. The production domain requires the matching production issuer, key, mode, rate limits and marked database under a separately authorized cutover.

Local 9fc1979 rejects an origin-only edit on configuration and account provision, checks the public issuer pair, keeps account labels neutral until valid configuration, distinguishes disabled from unavailable and allows retry. node --check customer.js, customer-browser.test.cjs, commercial/test-api.mjs and commercial/test-live-pilot.mjs passed using local fixtures. Browser evidence covers loading, 503, retry, disabled, test and production presentation. API and simulated pilot evidence includes staging boundary denial and refunds during a sales pause. No live Clerk, payment or deployment claim. [Release comparison and build failures](INFRASTRUCTURE.md#current-service-evidence) establish the scope of public behaviour.

### December 18 · free preview and standalone package

A06, C07, D01 and E01. At ad09053 the candidate removes the plan link, price toggles, checkout generation, paywall and disabled signup queue from the UI and runtime. Existing local workspaces and any historical interest records remain untouched. Legacy paid parameters are discarded. Only the free offer appears in structured data. Keep the owner's existing standalone demo link and provide a same-site copy for isolated review. An unrelated internal daily planning page remains in source and is excluded from public assembly.

The source mobile workflow passed after four reviews. The local assembly rejected an older PDF bundle on its actual hash and succeeded using the approved amended bytes. Allowlist, notice and tamper checks passed. An isolated Wrangler served the reviewed media and denied both internal planning routes. OCR and PDF worked under the candidate policy with zero external HTTP requests. The standalone layout then exposed a 1,039-pixel document at 390 pixels. Confining the absolute screen-reader label to the table fixed the overflow. The changed browser check and a standalone pass at widths 320, 390, 660, 768, 1024 and 1280 verified page width, legacy return, sample, navigation and no checkout.

[Standalone procedure](STAGING.md#standalone-free-preview). Local 33-file manifest SHA-256 `95d0c528fbdeffe7931f92ba6632040a1a56652825b0bb4a2934f2e0fcd06c22`. The 79-file combined result is a local intermediate candidate. No CI, external update or link deactivation. The existing standalone service and four independent Stripe links remain open launch risks.

### December 18 · customer journey and session handling

B05, B06, B08, C01, C04, D02, D03 and E01. Local 3d59d73 replaces the obsolete Professional placeholder, missing pricing links and download instructions with the signed-in journey, fixed price, term, refund window, review cap, limits and support. The [methodology](../methodology.html) distinguishes free evidence scoring from Professional EL-TRACK-1. The review draft adds the confirmed city and response target. Seller and provider review and publication authority are outstanding. The assembled local scan covered 17 HTML pages and 232 internal links with identity disabled, no missing routes or anchors and zero external requests. One 768-pixel Portfolio input reached 807 pixels. Constrained form widths passed the browser workflow at 320, 390, 768 and 1280. Policy paths from home, account and Professional passed at 390 and 1280.

Local 5d75577 clears workspace, billing, reports and operator details when the current session is rejected or membership changes. Reads use the current session and workspace generation. Sign-in loading is bounded. Clerk [session dates](https://clerk.com/docs/js-frontend/reference/objects/session) and change events support local expiry. The catalogue shows Professional and any previously granted access. The Worker supplies the active term end from the authorized view. A timer triggers a fresh server check, with no grant from a local clock.

The API, synthetic pilot and account browser suites passed. The changed cases covered the actual stored term, denial to another account, absence after revocation, clearing on 401 and membership 403, retry, simulated Clerk expiry, automatic term refresh without a focus event, retained export and subsequent loss of access. Real registration, email verification, return sign-in, recovery and provider session behaviour still require E02. The [aggregate checks](RECOVERY.md#proposed-read-only-inventory) in d542068 passed in SQLite only. No authorization from the earlier metadata read carries over.

### Release state

Advance in sequence with evidence for the exact candidate. All steps remain open.

| State | Evidence required |
|---|---|
| 1. DEVELOPMENT COMPLETE | Reviewed source, resolved critical defects, relevant checks and retrievable, reproducible build. |
| 2. READY FOR PRIVATE ACCEPTANCE | Isolated approved target, tester protection, rollback, recovery and deployment authority. |
| 3. PRIVATE ACCEPTANCE PASSED | Candidate verified end to end with isolated identities, workflows, denial cases and operator evidence. |
| 4. READY FOR PRODUCTION DEPLOYMENT | Approved release, policies, distribution, business, support, recovery, environment and explicit deployment authority. |
| 5. PRODUCTION DEPLOYED — SALES DISABLED | Matched active version, production identity, verified bindings, functional free experience, confirmed sales pause and event handling. |
| 6. CONTROLLED LIVE VERIFICATION PASSED | Separately authorized transaction, amount, signed fulfillment, access, receipt, reconciliation and exception controls. |
| 7. READY FOR COMMERCIAL ACTIVATION | Mandatory launch evidence reconciled, no unresolved critical defects, trained coverage and rollback available. |
| 8. COMMERCIAL LAUNCH AUTHORIZED | Explicit owner decision for the defined cohort. Record activation and verified customer behaviour separately. |

### Current work

The review date for each row is **2026-12-18 America/Edmonton** unless a later checkpoint records a change. This date verifies status against the linked evidence. Earlier tests retain their original dates. Eng means development Codex. Owner means the business owner. Priority, responsibility and status apply to the remaining dependency. The historical index below does not override this board. Use READY TO EXECUTE when dependencies are clear and work has yet to start.

**Mandatory before launch** covers the 11 engineering and acceptance items. **Requires owner intervention** covers 13 items needing an owner decision or access. Both classes gate their affected stage. Only the listed portions are deferrable. Status labels are scoped to the evidence in each row.

| ID and scope | Priority | Status | Responsible | Dependency and evidence | Last verified | Next action |
|---|---|---|---|---|---|---|
| A01–A06 · integrated baseline | P0 | COMPLETE AND VERIFIED | Eng | [Integrated CI and recovery](../COMMERCIALISATION.md#a--product-baseline-verified) cover source, free tools, Guide and disabled integrated storefront. | 2026-12-18 | Preserve this scope. Independent live links remain under C07. |
| B01–B04, B07 · foundation | P0 | COMPLETE AND VERIFIED | Eng | [Original foundation](../COMMERCIALISATION.md#b--commercial-foundation-p0) covers schema, static isolation, provider selection, staging sign-in and Worker integration. | 2026-12-18 | Keep historical scope distinct from production. |

### Mandatory before launch

| ID and scope | Priority | Status | Responsible | Dependency and evidence | Last verified | Next action |
|---|---|---|---|---|---|---|
| B05 · membership and access | P0 | IMPLEMENTED — VERIFICATION PENDING | Eng | [Two-owner local session](#december-18--isolated-workspace-access), owner refund evidence and [December 21 local pilot rerun](#december-21--acceptance-data-production-identity-and-live-offer). E02 pending. | 2026-12-21 | Prove cross-workspace denial, member revocation and original refunded-account denial on approved targets. |
| B06 · workspace | P0 | IMPLEMENTED — VERIFICATION PENDING | Eng | [Navigation](#december-18--e01-and-b06-workspace-navigation), expiry fixtures and December 21 local pilot rerun. E02 pending. | 2026-12-21 | Verify saved tasks, reports, links, return, expiry and revocation on the candidate. |
| B08 · privacy controls | P1 | IMPLEMENTED — VERIFICATION PENDING | Eng | [Owner export](#b08a-remote-checks), deletion review, simulated restore and December 21 local pilot rerun. D01 and D05 pending. | 2026-12-21 | Verify export, identity checks, hold, notice and provider handling. |
| C02 · fixed-price checkout | P0 | IMPLEMENTED — VERIFICATION PENDING | Eng | [Configuration safeguards](#production-configuration-safeguards) and seller disclosure. Live product and CAD 149 one-time price visually verified by owner; live tax/jurisdiction, binding and checkout unknown. | 2026-12-21 | Review live API price/tax settings, eligible jurisdictions, one-time SKU, cohort and protected checkout without activating sales. |
| C03 · signed events | P0 | IMPLEMENTED — VERIFICATION PENDING | Eng | [Pilot evidence](#production-configuration-safeguards) and December 21 local rerun. Dedicated endpoint unverified. | 2026-12-21 | Confirm signed event binding, replay and rejection under separate authority. |
| C04 · entitlement lifecycle | P0 | IMPLEMENTED — VERIFICATION PENDING | Eng | [Adverse events](#c06a-negative-payment-lifecycle-and-early-adverse-events), expiry and paused refund fixtures; December 21 local rerun. | 2026-12-21 | Verify term, dispute, late event and revocation after a sales pause. |
| C05 · receipts and portal | P1 | IMPLEMENTED — VERIFICATION PENDING | Eng | [Receipt handling](#december-18-pr-evidence-and-c05-receipt-access) and December 21 local rerun. Live portal and receipt settings unknown. | 2026-12-21 | Verify owner-only history, receipt delivery, access and portal restrictions. |
| C06 · payment exceptions | P0 | IMPLEMENTED — VERIFICATION PENDING | Eng | [Payment recovery](#december-19--payment-exceptions-and-checkout-recovery), previous sandbox refund and December 21 local rerun. | 2026-12-21 | Check original refund denial privately under E02 and provider delivery under E05. Preserve the prior order. |
| D02 · identity and isolation | P0 | IN PROGRESS | Eng | [Repository scan](SECURITY_REVIEW.md#repository-and-release-secret-review) resolved. Owner reports production Clerk keys configured and login confirmed, but public `/api/config` still returns 503 `identity_not_configured`, and staging Worker version 23 retains staging identity/database only (the unexpected `ACCEPTANCE_DB` binding was removed and verified). | 2026-12-21 | Review production Worker version, session controls, CSP, dependencies, rate limits and edge protection; keep staging and production identity boundaries separate. |
| D07 · operator access | P1 | IMPLEMENTED — VERIFICATION PENDING | Eng | [Reconciliation](#december-18--sales-pause-and-operator-verification), local denial and December 21 local rerun. E02 pending. | 2026-12-21 | Verify operator and non-operator behaviour and exception handling privately. |
| E01 · complete customer journey | P0 | IN PROGRESS | Eng | [Account startup](#december-18--customer-deployment-and-identity), [navigation](#december-18--e01-and-b06-workspace-navigation), [local accessibility increment](#december-21--local-accessibility-review-increment) and local fixtures passed. Owner reports production login confirmed. Complete private acceptance journey still open. | 2026-12-21 | Resolve remaining critical failures first. Finish onboarding, errors, mobile, desktop, accessibility and independent claims review. |

### Requires owner intervention

| ID and scope | Priority | Status | Responsible | Dependency and evidence | Last verified | Next action |
|---|---|---|---|---|---|---|
| C01 · commercial value | P1 | BLOCKED — OWNER ACTION | Owner | Offer approved. E04 evidence absent. | 2026-12-18 | Compare actual customer value with free alternatives. |
| C07 · live catalogue and billing | P0 | BLOCKED — OWNER ACTION | Owner | [Stripe connections](LAUNCH_OPERATIONS.md#stripe-environment-reconciliation) showed only test mode. Owner confirms the live restricted API returned HTTP 200, all legacy subscription offerings are archived with Assurance Professional (CAD 149 one-time, `tax_behavior=exclusive`) as the sole commercial offering, the amended default billing portal settings now have `STRIPE_LIVE_PORTAL_CONFIGURATION` installed in production, and `STRIPE_LIVE_COHORT` and `APPROVED_PILOT_SELLER` are installed. Payouts, receipts, public details, the four legacy AuditPilot payment links and the existing Base44 webhook were previously confirmed; international payment configuration must be preserved. | 2026-12-22 | Preserve the price and tax settings and do not recreate the product or price. Send one Stripe test event for positive webhook verification, assess jurisdiction-specific tax obligations separately, and keep sales disabled until the final authorization. Do not repeat the confirmed checks. |
| D01 · privacy and providers | P1 | BLOCKED — OWNER ACTION | Owner | [Provider review](LAUNCH_OPERATIONS.md#service-provider-review) needs private terms and country evidence. | 2026-12-18 | Confirm purposes, countries and agreements. Eng observes authenticated traffic in E02. |
| D03 · legal and licensing | P1 | IN PROGRESS | Owner and reviewer | [OCR attribution](#ocr-library-attribution) decision record prepared (recommend accept; reviewer sign-off pending). The owner approved the revised commercial wording and small-supplier tax treatment (subject to continued eligibility) and directed reuse of the installed seller information for authorized pre-purchase disclosures rather than duplicate entry; that value remains a Worker secret and must not be exposed publicly without approval. Country-specific processing evidence is now recorded per provider in the [provider register](LAUNCH_OPERATIONS.md#service-provider-review). The standalone AuditPilot notice gap is excluded from launch scope. | 2026-12-22 | Reviewer: sign off the attribution record. Obtain explicit publication approval before any public seller details are added. |
| D04 · business, tax and accounting | P0 | BLOCKED — OWNER ACTION | Owner | [Municipal application](LAUNCH_OPERATIONS.md#municipal-application-update--2026-12-16) submitted; owner reports the business permit approved. No GST/HST registration reported. Owner confirms the live price has `tax_behavior=exclusive`, while checkout disables automatic tax and requires the fixed CAD 149 total. The owner approved using Stripe's existing reports and CSV exports (no separate system or purchased service), keeping the price and exclusive behavior with automatic tax off where legally appropriate, weekly monitoring of qualifying gross taxable revenue (current quarter plus four consecutive quarters, including qualifying non-Stripe revenue), a CAD 20,000 flag and CAD 25,000 registration-prep start, CRA effective-date compliance (the 29-day deadline is not a grace period), and preserving international capability. Deployment is not delayed solely for future registration. The owner approved the small-supplier tax treatment subject to continued eligibility. | 2026-12-22 | Keep price and tax switches unchanged. Obtain accountant/CRA review of the small-supplier threshold, the qualifying-revenue definition, registration effective dates and post-registration collection. The owner-reported permit approval does not establish tax or legal clearance. |
| D05 · data recovery | P0 | IN PROGRESS | Owner and Eng | [Restored workspace](#december-19--restored-workspace-and-payment-integrity), [offline comparison](#offline-recovery-comparison) and December 21 local D1 rerun passed. RTO/RPO of 24 hours, the drill-commencement recovery point, zero differences, the verification criteria and the unbound production state were approved. The two authorized inventory reads completed (production zero in 12 presence checks; staging at 0008 with a matched revoked refund and no active paid grant). The owner reports the protected drill completed successfully with zero differences; the encrypted backup is preserved, its ciphertext digest matches, and decryptability is owner-confirmed. Production migrations 0009–0012 were applied on December 21 after a privately stored Time Travel bookmark; post-checks verified the unchanged marker, five disabled products, 18 tables, 4 views, 13 triggers and 12 migrations with nothing pending. | 2026-12-21 | Retention tracking, review, notice and deletion remain disabled and need separate approval. Preserve holds. |
| D06 · support | P1 | BLOCKED — OWNER ACTION | Owner | [Playbook](LAUNCH_OPERATIONS.md#support-playbook) prepared. Two-business-day target. Owner designates Sarah as primary operator and directs pausing new sales when unavailable. | 2026-12-21 | Confirm escalation and backup coverage in a timed exercise; no new expense. |
| D08 · incident detection | P1 | IN PROGRESS | Owner | [Zero notification policies](LAUNCH_OPERATIONS.md#monitoring-and-free-plan-limits) historically. Owner configured major and critical incident alerts; Workers and usage alerts were unavailable in the dashboard. Read-only Worker metrics returned 447 requests and 0 errors over 24 hours. Free monitoring only. | 2026-12-22 | Confirm the support-inbox recipient and remaining coverage within the free plan. |
| E02 · private acceptance | P0 | IN PROGRESS | Owner and Eng | [Acceptance database independently verified](#december-21--private-access-and-isolation-verification): 12 migrations, marker, zero records; staging `ACCEPTANCE_DB` binding removed in verified version 23. The `efficiency-labs-acceptance` Worker is deployed with only `ACCEPTANCE_DB`, both rate limits, assets and no secrets or payment variables; preview URLs are disabled and there are no routes. The owner reports Worker-level Access with All Traffic, Allow and two approved emails; its hostname is active (workers.dev only) and Access redirects every probed path to the team login with no content. The AUD was reconciled to the intercepting application and the deployment-mode preflight passes 19/19. | 2026-12-21 | Advance the [coordinated tests](STAGING.md#one-coordinated-session) only after separate fixture authorization. Do not recreate the Access application, D1 or migrations. |

### December 21 · Worker-level Access reported; hostname protection verified

2026-12-22 10:06 America/Edmonton. E02. The owner reports Worker-level Access protection enabled for `efficiency-labs-acceptance` through the Security dashboard, with All Traffic, Allow and two approved email addresses. Read-only checks plus one authorized reactivation; no Access or DNS change, fixture or database change.

- **Corrected HTTPS test.** The earlier bounded check used `efficiencylabs.workers.dev` instead of the account's verified `elefficiencylabs.workers.dev`, so its TLS failures were invalid and no infrastructure conclusion rests on them. One HTTPS test against the correct existing staging hostname returned HTTP 200.
- **Hostname protection verified.** `workers_dev` is enabled for `efficiency-labs-acceptance` only (preview URLs false, routes empty). Every probed path (`/`, `/index.html`, `/customer.html`, `/api/config`, `/api/health`, `/assets/app.js`, `/favicon.ico`, `/studio.css`) returns HTTP 302 to the team login with no application content. The Worker's own JWT validation remains fail-closed behind Access.
- **AUD reconciled and redeployed.** The login redirect identifies the application that actually intercepts the hostname; its AUD differs from the separately supplied Worker-level application AUD. The private configuration was reconciled to the intercepting application (19/19 deployment-mode checks) and the acceptance Worker was redeployed, so the deployed binding now matches. No Access application was created or changed.
- **Fixture session requires the owner's authenticated browser.** Activating the active, shared, expired and revoked phases and verifying sign-in, workspace isolation, entitlement enforcement, exports, privacy controls and shutdown requires Access sign-in (email one-time code) and the two synthetic Clerk identities, which this non-interactive session does not hold. No fixture phase was activated and the acceptance database remains in its safe empty state; no unverifiable state was left behind.
- **Automated acceptance lifecycle passed (synthetic).** `commercial/test-live-pilot.mjs` now drives the acceptance wrapper with two synthetic identities through the approved fixture phases: active grant with one owner and one unmatched grant, cross-workspace denial of access/members/export, shared membership, owner-only export, member revocation, expiry with retained history, and revoked shutdown with products disabled and both workspaces preserved. It runs against an in-memory D1 seeded from the migrations and `acceptance-only.sql`; no provider, real identity or customer data was used. Clerk client scripts and JWKS at the development issuer return HTTP 200 and the issuer/key pair matches, so no code defect was found; the dev instance's user policy remains interactive.
- **Remaining.** The redirect on every path demonstrates All Traffic scope; the email allowlist is owner dashboard evidence that the current Access scopes cannot read. Coordinated fixture testing needs separate authorization; [the session plan](STAGING.md#one-coordinated-session) is prepared.

### Existing supporting evidence

| ID and scope | Priority | Status | Responsible | Dependency and evidence | Last verified | Next action |
|---|---|---|---|---|---|---|
| V05 · corrected preflight | P0 | AWAITING APPROVAL | Owner and Eng | [Private pairing and count passed](#corrected-staging-preflight). Protected environment is on older code. | 2026-12-18 | Keep branch protections. Use corrected workflow only after authorized integration. |
| L01 · OCR and PDF | P1 | IN PROGRESS | Eng and reviewer | [Model provenance](#model-provenance-and-pdf-distribution) and native source audit. Link evidence incomplete. | 2026-12-18 | Obtain native link evidence and route notices for D03 clearance. |
| V02 · managed runtime | P1 | IMPLEMENTED — VERIFICATION PENDING | Eng | [Local policy observation](#december-18--private-account-browser-policy) and script digests. E02 needed. | 2026-12-18 | Observe managed origins on authenticated and recovery paths. |
| V03 · policies | P1 | AWAITING APPROVAL | Owner | [Policy navigation](#v03a-customer-policy-navigation) passed for prior wording. D03 pending. | 2026-12-18 | Reconcile current decisions and request publication separately. |
| V04 · support exercise | P1 | BLOCKED — OWNER ACTION | Owner | [Offline checklist](#v04a-offline-support-checklist) prepared. | 2026-12-18 | Exercise with actual coverage under D06. |
| R01–R05, B08a · retention and export | P1 | IMPLEMENTED — VERIFICATION PENDING | Eng | [Review guards](#r05-operator-notice-clearance) and [export](#b08a-remote-checks) verified in development. | 2026-12-18 | Verify operational use with B08 and D05. Keep tracking, notices and erasure off. |
| V01, V06 · archive integrity | P1 | COMPLETE AND VERIFIED | Eng | [6786b37 release](#december-18-pr-release-and-preview-incident) verified for the PR merge checkout. | 2026-12-18 | Check only changed candidates against their own checkout, manifest and digest. |
| P00 · legacy publishing | P0 | BLOCKED — OWNER ACTION | Owner | [Legacy Pages and main deploys](INFRASTRUCTURE.md) remain active. | 2026-12-18 | Keep main frozen. Review before any integration. |
| P01 · development publishing | P0 | COMPLETE AND VERIFIED | Owner and Eng | [Unexpected automatic preview](INFRASTRUCTURE.md#december-18-build-change). December 21 PATCH authorization could not proceed: account and Worker verified, Workers Builds reads returned 403, preview identifier unverified and no PATCH sent. Later owner visual confirmation that automatic builds are disabled for the existing `launch-policy-review` preview; accepted as owner visual dashboard evidence, not Workers Builds API readback. Fast-forward push at acbb2ff passed nine same-commit CI jobs with no Workers Builds check. | 2026-12-21 | Preserve the exclusion and recheck the dashboard before any future development push. No token troubleshooting; no PATCH sent. |

### Deferrable until after launch

All rows are P2, **DEFERRED — OUTSIDE LAUNCH SCOPE**. Owner to revisit only after launch and a new scope decision. The approved single-payment offer in the [owner queue](LAUNCH.md#owner-action-queue) is the basis for deferral.

| Scope | Reason |
|---|---|
| C02, C04, C05 · recurring billing, subscription portal operations and other paid SKUs | Professional is a single payment for 12 months. Preserve legacy subscriptions and verify their dependencies before changing anything. |
| D06, D08 · public SLA, marketing analytics and automated CRM | Use the internal support targets, minimal operational monitoring and consent-aware beta evidence. |
| E06 · wider rollout and long-term cohort analysis | First-cohort authorization, initial reconciliation and monitoring are required. Expansion needs a later decision. |
| Previously deferred enterprise, mobile, raw receipt storage, paid AI and accounting integrations | Outside the approved offer. No additional launch criteria. |

## Supporting evidence register

| ID | Scope | Status | Dependency | Evidence / commit |
|---|---|---|---|---|
| P00 | Manual main-only Pages job | Remote PR only | Adoption on main by owner | b1b4522, test_publishing.py and test_build_preview.py passed |
| P01 | External publishing boundary | Verified — owner visual (December 21) | Preview exclusion | The December 18 configuration change supersedes the earlier clearance at 699ec86. [Push safeguard](INFRASTRUCTURE.md#development-push-safeguard) and [December 21 confirmation and push verification](#december-21--preview-exclusion-confirmed-and-push-verified): owner visually confirmed automatic builds disabled for the existing `launch-policy-review` preview; Workers Builds API readback unavailable (403, not claimed); fast-forward push `acbb2ff`, nine same-commit CI jobs, release artifact 17470628436 verified for merge checkout `de996e12`. |
| R01 | Free and refunded calendar review | Remote review logic | B08, migrations 0009 and 0010 | 7753002, npm test --prefix commercial, python3 commercial/test_schema.py and node --experimental-sqlite commercial/test-live-pilot.mjs passed. No remote migration. |
| R02 | Notice and hold review | Remote classification only | R01, D01 | 7753002, test-retention and test-api passed for renewed activity, late delivery, holds and dispute precedence. Evidence intake, delivery, export and erasure remain closed. |
| R03 | Invalidate stale notices after ownership, privacy or hold changes | Verified on PR b4929db | R02, migration 0011 | See the notice guard tests below. No delivery or erasure capability. |
| B08a | Consistent owner workspace export | Verified on PR 6738ca4 | B08, R02 | See export checks below. External provider records remain outside this export. |
| L01 | OCR and WASM provenance | Review required | D03, upstream notices | [Source and binary comparison](#ocr-library-attribution) complete for the inspected inputs. Distribution clearance pending. |
| V01 | Independently verify baseline artifact | Verified for B | B02 | Run 49865937070, artifact 17029854289, merge c6ca93a3fd2b6d1bfb512f2ca132ba9762c7e0da. All 75 SHA-256 entries equal local combined dist and archive. Repeat for every new candidate. |
| V02 | Runtime dependencies | Open | D02 | Built pages use static CSS. The raw Guide compiler input retains a CDN tag. Optional paired integrity checks d06dd6f. Managed Clerk review remains open. |
| V03 | Approved policy links | Open | D03 | Approved wording. V03a checks links in the candidate. Publication withheld. |
| V04 | Support exercises | Open | D06 | V04a offline checklist. Operator coverage and capacity remain open. |
| V05 | Staging connectivity | Private pass, protected job pending | B04, authorized integration | See [corrected preflight](#corrected-staging-preflight). The prior 403 is historical. |

## Release verifier V06

Remote archive verification passed at 699ec86. Depends on V01, L01 and B02. Run `python3 scripts/verify_release.py ARCHIVE COMBINED_DIST CHECKOUT_SHA` using the PR merge SHA for pull requests. The implementation commit is the one introducing scripts/verify_release.py. Verified artifact 17029854289 against the original combined build, 75/75. In-memory alterations rejected 7/7 (duplicate, unexpected traversal path, omitted file, modified bytes, symlink, wrong SHA and manifest mismatch). See the execution record below.

V03 and V02 have partial verification in V06. Both home and customer policy links exist. The combined guide excludes the Tailwind CDN. Only generated output is intended to be served. L01 checks approved OCR bytes including model, WASM and package licenses. This cannot establish downstream notice sufficiency or legal clearance.

## Original criteria index

Scope and historical test evidence are in the corresponding numbered entries of COMMERCIALISATION.md at B. Status below preserves their stated scope. Production and human acceptance require separate evidence.

| ID | Status | Dependency | Reference |
|---|---|---|---|
| A01 | Historical pass | Original assets | B / A01 |
| A02 | Historical pass | Original assets | B / A02 |
| A03 | Historical pass | Original assets | B / A03 |
| A04 | Historical pass | Original assets | B / A04 |
| A05 | Historical pass | Original assets | B / A05 |
| A06 | Historical pass | Original assets | B / A06 |
| B01 | Historical pass | A01–A06 | B / B01 |
| B02 | Historical pass | A01–A06 | B / B02 |
| B03 | Historical pass | A01–A06 | B / B03 |
| B04 | Historical pass | A01–A06 | B / B04 |
| B05 | Open | A01–A06 | B / B05 |
| B06 | Open | A01–A06 | B / B06 |
| B07 | Historical pass | A01–A06 | B / B07 |
| B08 | Open | A01–A06 | B / B08 |
| C01 | Open | B01, B05–B08 | B / C01 |
| C02 | Open | B01, B05–B08 | B / C02 |
| C03 | Open | B01, B05–B08 | B / C03 |
| C04 | Open | B01, B05–B08 | B / C04 |
| C05 | Open | B01, B05–B08 | B / C05 |
| C06 | Open | B01, B05–B08 | B / C06 |
| C07 | Open | B01, B05–B08 | B / C07 |
| D01 | Open | Privacy and operations review | B / D01 |
| D02 | Open | Privacy and operations review | B / D02 |
| D03 | Open | Privacy and operations review | B / D03 |
| D04 | Open | Privacy and operations review | B / D04 |
| D05 | Open | Privacy and operations review | B / D05 |
| D06 | Open | Privacy and operations review | B / D06 |
| D07 | Open | Privacy and operations review | B / D07 |
| D08 | Open | Privacy and operations review | B / D08 |
| E01 | Open | B, C and D gates by release scope | B / E01 |
| E02 | Open | B, C and D gates by release scope | B / E02 |
| E03 | Open | B, C and D gates by release scope | B / E03 |
| E04 | Open | B, C and D gates by release scope | B / E04 |
| E05 | Open | B, C and D gates by release scope | B / E05 |
| E06 | Open | B, C and D gates by release scope | B / E06 |

## PR 2 synchronization evidence, 2026-12-17

Five commits after 4e38838 through 699ec8659c3ba400d92520cce0137082ff9ac356 on launch-policy-review, draft against unified-studio. Successful runs at this head were Studio 50141510768, browser review 50141510824, guide 50141510805, runtime 50141511012 and consolidated release 50141510843. Verified artifact 17157087761 against merge 0915ec91f88d30f8d3fc37551737e505c7a11773, archive SHA-256 bf4b2d79fc6f45b59a7321070f577e73011098d432a7e56e28dfaeed20c19a2b and 75/75 local combined files using scripts/verify_release.py. No production acceptance or permission to send notices, erase data, deploy or enable billing.

L01 follow-up 0a99154d57a263a24c492bffa0a38d795d921971. Verified ten local inputs, rejected one mutated model and reproduced approved-evidence.json exactly. The compressed and decoded English model matched the [integerized distributor file](https://github.com/naptha/tessdata/blob/806cd9adc8c6e8abc11c782db1818c990576bebc/4.0.0_best_int/eng.traineddata.gz). The original [floating-point source](https://github.com/tesseract-ocr/tessdata_best/tree/e12c65a915945e4c28e237a9b52bc4a8f39a0cec) differs. The [core license](https://github.com/naptha/tesseract.js-core/blob/027867a5ab2e2e5b3736757b199b39e07706cf99/LICENSE) matched the installed copy. Conversion reproducibility and bundled attribution obligations remain open.

Isolated regression with pinned dependencies passed PDF export and synthetic OCR with zero external media requests.

```bash
python3 scripts/build_preview.py
AUDITPILOT_LOCAL_OCR=1 node commercial/auditpilot-build/build.mjs
python3 -c 'import json,pathlib; p=pathlib.Path("commercial/auditpilot-build"); assert json.loads((p/"approved-evidence.json").read_text()) == json.loads((p/"candidate-evidence.json").read_text())'
AUDITPILOT_LOCAL_PDF=1 AUDITPILOT_LOCAL_OCR=1 AUDITPILOT_NETLOG="$PWD/net.json" node auditpilot-media.test.cjs
python3 scripts/summarize_media_netlog.py "$PWD/net.json" "$PWD/summary.json" --offline-media
```

## R03 — notice guard tests

Migration 0011 and the matching Worker must be reviewed together. Repeated clearance cannot reuse a notice dated on or before the invalidation time. Old evidence with no bound active owner cannot reach final manual review. Before considering a remote rollout, verify migrations 0009–0011 on a protected copy. Do not enable tracking until the view is available. No backfill, operator writes, delivery or deletion were performed on a remote system.

The in-memory tests exercise a mismatched owner and eight state changes (legal hold, dispute, failed delivery, owner revocation, role change, identity change, suspension and privacy review). The old notice stays invalid and a fresh one requires another 30 days. A disposable Wrangler D1 applied 11 migrations with zero review rows and zero enabled products.

```bash
node --experimental-sqlite commercial/test-retention.mjs
node --experimental-sqlite commercial/test-api.mjs
node --experimental-sqlite commercial/test-live-pilot.mjs
python3 commercial/test_schema.py
state=$(mktemp -d)
node_modules/.bin/wrangler d1 migrations apply DB --local --config wrangler.local.json --persist-to "$state"
node_modules/.bin/wrangler d1 execute DB --command 'SELECT (SELECT COUNT(*) FROM d1_migrations) AS migrations, (SELECT COUNT(*) FROM retention_review_v3) AS reviews, SUM(enabled) AS enabled FROM products' --json --local --config wrangler.local.json --persist-to "$state"
```

### R03 remote checks

Head b4929dbb60de300c1d93007d2382cc2dac8d6ed7 passed Studio 50145151600, guide 50145151767, runtime 50145151622, browser review 50145151630 and combined 50145151545. Independent verification of artifact 17156798455 matched the GitHub ZIP digest, merge 781a3c986f9a688a482db66761aca73f9b4790e1 and 75/75 local files. No remote schema change.

### B08a export checks

The owner export checks section counts in a single D1 batch. No partial success if results are missing. The browser rejects an unexpected workspace, schema or missing section. The export excludes provider-side identity, payment records and browser-local data. No deletion follows a download.

- `node --experimental-sqlite commercial/test-api.mjs` passed with 1,001 additional synthetic entitlements and an intentionally shortened result. The latter returned 503 without a partial body.
- `node --experimental-sqlite commercial/test-live-pilot.mjs` passed with a synthetic refunded account, paid records retained and outsider access denied.
- `node --check customer.js` and `node customer-browser.test.cjs` passed, including wrong-workspace and missing-section rejection.
- Combined build passed the guide and media tamper checks with 75 public files. Actual staging acceptance remains open.

### B08a remote checks

PR head 6738ca403d571b64ea964374fad4b33429db6fa8 passed Studio 50145669989, guide 50145670283, runtime 50145670458, browser 50145670163 and consolidated 50145670033. Verified artifact 17158847110, GitHub archive digest, merge 2ecb1efc2000a5264a01018c8ff2533deecdd27e and all 75 local files. No live payment or customer export performed.

### L01a notice integrity — local candidate checks

Depends on L01. The existing public notice now carries the tessdata_best license and nine native dependency notice sections covering eight components. See auditpilot-build/notice-sources.json for source revisions, raw SHA-256 values, included sections and text hashes after whitespace normalization. The [core build](https://github.com/naptha/tesseract.js-core/blob/027867a5ab2e2e5b3736757b199b39e07706cf99/build.sh) and its [submodules](https://github.com/naptha/tesseract.js-core/tree/027867a5ab2e2e5b3736757b199b39e07706cf99/third_party) establish build inputs. Exact linkage and distribution clearance remain open. OpenLibm is recorded as pending because its copyright text includes personal contact details. Do not publish this development candidate.

Combined build and loopback Worker tests passed with COMPILED_GUIDE_DIR and LOCAL_MEDIA_DIR set as in BASELINE.md. Verified all 21 existing media hashes, rejected a shortened notice, verified served notice SHA-256 b3af1f1a76e39fe0088277ee00d1853b916f4e590a0cf79724bfeb06f399d955 and confirmed HTTP 404 for the source manifest. Compared all 75 files with B08a. Only the public notice changed.

### L01a remote checks

0e6484f2c85022d9fc929cd9af273380db77bff6 passed Studio 50146420919, guide 50146420549, runtime 50146422332, browser 50146420775 and consolidated 50146420665. Artifact 17159113781 matched its GitHub ZIP digest, merge 9f2d9f6873304bc0b0ad2432e332d9e6e80cdc49 and all 75 local files. This verifies notice packaging only.

### V02a static CSS and demo script integrity

Depends on V02 and the reviewed Guide lock. Default and combined preview tests found zero Tailwind Play CDN references in generated pages. The original Guide input is preserved for byte-for-byte source verification. Default preview uses the approved Guide CSS. Demo and readiness CSS are generated using the original palettes and locked Tailwind 3.4.17. Removed stray Markdown fences from readiness.html. All three demo CDN assets matched the locked React, React DOM and Babel bytes. Browser tests fulfill these requests from local npm files with other external requests blocked.

- `node commercial/guide-build/static-css.mjs` and `python3 scripts/check_browser_dependencies.py` passed.
- `python3 scripts/test_build_preview.py` passed for default and combined builds. Two added stylesheets bring the combined candidate to 77 files.
- `node static-styles.test.cjs` passed at 390 and 1280 pixels after correcting an assertion to include the displayed step number.
- `GUIDE_CANDIDATE=1 GUIDE_TEST_ROOT=dist GUIDE_CSP_ENFORCE=1 node guide-browser.test.cjs` and combined `python3 scripts/test_local_worker.py` passed with all six guide modules and exports.

V02a remote evidence for `83e39fff227b54cfa769b1175e4fcdb04ceb0819` on draft PR #2 passed all five workflows (50147530814, 50147530824, 50147530663, 50147530709, 50147530817). Verified the GitHub digest of artifact 17158858706 from merge candidate `b57e7fd243f0e5500d5cc86b711e688897f12932` and matched 77 of 77 files locally.

### V02b managed identity script integrity (partial)

Depends on V02 and D02. Paired optional SHA-384 checks cover the two issuer scripts. No tenant configuration changed. Actual tenant bytes, upgrade procedures, transitive dependencies and sign-in recovery remain open.

- `node commercial/test-api.mjs` passed with four invalid configurations, a valid pair and the existing unconfigured case.
- `node customer-browser.test.cjs` passed in Chromium with managed and pinned fixtures. A partial pair requested zero scripts. UI and SDK mismatches stopped after one and two requests respectively. Neither loaded the SDK successfully.
- `node commercial/test-live-pilot.mjs` passed using synthetic providers. Combined `python3 scripts/test_build_preview.py` passed with 77 files.

V02b remote evidence for `d06dd6fb690cba8d4381e13f26548aedde6c0624` passed five workflows (50148249850, 50148249970, 50148249917, 50148249959, 50148249945). Verified GitHub digest for artifact 17159996490 from merge candidate `91385230e2dfabd2f26e4c0778ff69acb1fa7512` and matched 77 of 77 files locally.

### V03a customer policy navigation

Depends on V03 and D03. In the combined build, `node policy-browser.test.cjs` passed four round trips from Home and Account at 390 and 1280 pixels. Checks cover nine headings, refund, privacy, retention and support topics, visible contact text matching its email link and return navigation. External requests blocked. No email sent or policy published. Added to the existing PR candidate workflow. `python3 scripts/test_publishing.py` passed.

V03a verified on PR #2 at `54cfccadfb70b4a37cb3c6a9b87a614ad91765d6`. All nine checks passed. Run 50148634776 artifact 17158359432 matched all 77 local files.

### V04a offline support checklist

Depends on D06 and the approved internal targets. Synthetic scope only. Run `node commercial/test-support.mjs` and `npm test --prefix commercial`. Seven categories and four invalid inputs exercise triage, scope checks and escalation instructions. Real inbox handling, staffing, response times and operational sign-off remain open.

V04a verified on PR #2 at f26632d. Nine GitHub checks passed. Run 50196107871 artifact 17181926609 matched 77 local files. Operational capacity remains open.

### R04 withdrawn notice replay

Depends on R03 and migration 0012. Reproduced final manual review after withdrawing and replaying a verified timestamp. The withdrawal now invalidates that timestamp and older evidence. Updates cannot clear or reduce the cutoff. No notice delivery, erasure or remote migration.

Local checks passed with `npm test --prefix commercial` (nine invalidation scenarios, cutoff rollback attempts and fresh delivery waits), `python3 commercial/test_schema.py`, `node commercial/test-live-pilot.mjs` and `node_modules/.bin/wrangler d1 migrations apply DB --config wrangler.local.json --local --persist-to "$d"` with a new temporary directory and all 12 migrations.

R04 verified on PR #2 at 7a20129. All five workflows passed. Run 50197257216 artifact 17181532902 matched 77 local files.

### C06a negative payment lifecycle and early adverse events

Depends on C02–C04. A signed dispute with matching order metadata but no matching checkout intent previously returned 200. Before fulfillment, adverse events now require an independent match against the stored checkout session. The mismatched fixture returns 409 without a hold. A verified early dispute remains effective through replay and delayed fulfillment.

`node commercial/test-live-pilot.mjs`, `npm test --prefix commercial` and `node commercial/test-stripe-signature.mjs` passed locally. Four expired, failed and cancelled event fixtures grant no access. Retrying an expired checkout creates no replacement. Synthetic evidence only. Actual provider dispute, portal, browser denial and lifecycle checks remain open.

C06a verified on PR #2 at b6045b5. All five workflows passed. Run 50197646489 artifact 17181283611 matched 77 local files.

### D05a recovery of current safeguards

Depends on D05 and R04. `npm test --prefix commercial` passed with all 12 migrations, populated synthetic records, retention evidence, protected withdrawal cutoff and rejected production marker after restore. `python3 scripts/test_d1_recovery.py` passed with Wrangler 4.171.0. Two disposable local databases produced byte-identical exports. Checked the restored hold and cutoff in D1. Direct integrity_check failed under local Wrangler, so SQLite verified integrity and foreign keys on the re-export. Protected staging backup, actual restore exercise and owner recovery targets remain open.

D02 public header check, 2026-12-17. Chromium GET with scripts disabled followed /customer.html to /customer on efficiencylabs.ca. HTTP 200 with no-store, noindex/nofollow, nosniff, DENY, frame-ancestors none, object-src none, base-uri self, strict-origin-when-cross-origin and camera, microphone and geolocation disabled. No authentication or account data accessed.

D05a verified on PR #2 at 8f4cf39. Five workflows passed. Run 50198259051 artifact 17182402444 matched 77 local files.

### D01a initial page network audit

Depends on D01 and V02a. Initial local observation found unpkg scripts on the demo and a Google Fonts stylesheet on readiness. The assembled release now uses the locked compiler and local assets. No change to reviewed Guide or media hashes. One generated demo-app.js brings the combined inventory to 78 files.

`node candidate-network.test.cjs` passed for 18 signed-out pages with no external requests observed. `node static-styles.test.cjs` passed at 390 and 1280 pixels. `node commercial/guide-build/static-css.mjs`, `python3 scripts/test_publishing.py` and combined `python3 scripts/test_build_preview.py` passed. Authenticated network review remains open.

D01a verified on PR #2 at 8846b95. Five workflows passed. Run 50198737355 artifact 17183057626 matched 78 local files.

### V05a staging preflight response validation

Depends on V05. The previous probe would accept any successful JSON response from Clerk. The new probe refuses redirects and checks the [Clerk TotalCount response](https://github.com/clerk/openapi-specs/blob/main/bapi/2021-02-05.yml) and Cloudflare list envelopes. No change to workflow triggers, permissions or secrets. `python3 scripts/test_staging_probe.py` passed 12 response fixtures and redirect rejection offline. `python3 scripts/test_publishing.py` passed.

The staging 403 is unresolved. The owner must verify the existing Clerk development instance and matching staging environment secrets privately, then authorize a read-only preflight on unified-studio after review. No live preflight was dispatched.

V05a verified on PR #2 at 1bdf336. All five workflows passed. Run 50199082725 artifact 17183626337 matched 78 local files. Real staging preflight remains gated.

### R05 operator notice clearance

Depends on R04 and B08. Missing identity, active owner, hold, dispute, privacy or delivery status evidence at the calendar threshold now requires clearance. The read-only queue rejects a missing safeguard with HTTP 503. `npm test --prefix commercial` and `node commercial/test-retention.mjs` passed, including six missing facts, verified dates and a 101-workspace pagination test. No communications or erasure enabled. The current operator procedure supersedes the original migration 0009 notes.

R05 verified on PR #2 at 09c74e4. Five workflows passed. Run 50199409076 artifact 17182084154 matched 78 local files.

### V03b approved offer and policy access

Depends on V03, C01 and C05. `node customer-browser.test.cjs` passed against synthetic billing. Checkout stayed hidden for five inconsistent offers with zero purchase requests. The approved terms and refund window precede checkout. Keyboard navigation from policies to checkout and viewport checks passed at 320 and 1280 pixels. Combined `node policy-browser.test.cjs` passed four return paths. `node commercial/test-live-pilot.mjs` passed. No live seller disclosures or payment activation.

V03b passed five workflows at c0c3b7e. Run 50199778400 artifact 17184130040 matched all 78 local files.

### V05b staging access still blocked

Owner-authorized GitHub Actions run 50203445922 on unified-studio e9e2b0e failed with exit 1 after the staging secrets were updated. Both credential format checks and Cloudflare Workers and D1 list checks passed. Clerk GET /v1/users/count returned HTTP 403. The old probe did not capture enough information to distinguish an API denial from a gateway response. No credential change or provider write was attempted.

The development probe now identifies itself and logs only fixed response categories. Offline `python3 scripts/test_staging_probe.py` passed 16 response cases and redirect rejection. `python3 scripts/test_publishing.py` passed. A future approved run must verify actual access. Keep provider secrets and response content private.

### V05c staging identity diagnosis

Run 50203445922 used unified-studio e9e2b0e and Python's default HTTP client. The GitHub Staging environment contains both expected Clerk names. Key format checks passed before and after the December 11 updates. Earlier run 48695602587 failed on the instance request and 48699402003 failed on the count request. No secret values were obtained.

Credential-free control GETs to the same Clerk count endpoint returned HTTP 403 with an explicit user-agent denial and code 1010 for the default Python client, and HTTP 401 for the named client in 87c74ef. This strongly supports filtering but the original response body was unavailable. Neither control authenticates the stored key. Reuse the existing staging credentials first. Verify the identified client on an approved run before considering any credential changes. A count response alone cannot prove instance pairing.

All 13 staging configurations agree with the staging Worker's public development issuer and publishable key. Public config and signing keys returned 200. Apex config returned 503 identity_not_configured, consistent with the staging origin boundary. Preserve origin checks. B04 records previous staging sign-in, provisioning and sign-out. Browser session verification uses public signing keys, independently of administrative access. No new authenticated session or production verification performed.

V05b passed five PR workflows at 87c74ef and artifact 17185088269 matched all 78 files. For V05c, `python3 scripts/test_staging_probe.py` passed 19 offline cases plus redirect rejection including client identification, redaction and negative controls. `python3 scripts/test_publishing.py` passed.

### V05d verify staging instance pairing independently of user count

V05c at f814ac2 passed all five PR workflows. Run 50205918095 artifact 17184754786 matched 78 local files. GitHub environment branch policies permit only unified-studio for Staging. Preserve that restriction.

The preflight compares the development publishable key's issuer to the SHA-256 of the existing public staging issuer, then compares RSA signing key identifiers, moduli and exponents with the authenticated [Clerk instance key set](https://github.com/clerk/openapi-specs/blob/main/bapi/2021-02-05.yml). Only the fixed Clerk API origin receives its bearer token. Key overlap allows rotation. A mismatch requires investigation of instance selection and rotation before any key change. A successful pairing with a denied count isolates the failure to the count operation. The original count check remains required.

Local validation passed with python3 scripts/test_staging_probe.py (19 response cases, redirect rejection and 10 pairing cases) and python3 scripts/test_publishing.py. A credential-free GET confirmed the existing issuer pin and public signing key parser with a simulated backend. No authenticated pairing result yet. This requires the reviewed workflow on the authorized branch.

### V05d checkpoint and B05/D02 concurrent account limits

Draft PR #2 at a453c17 passed all nine jobs across five workflows. Run 50206826564 artifact 17187331226 matched all 78 independently assembled files at merge checkout bc7dfd307a017a7d9aa99a39a9220866667f637f. The staging environment still permits only unified-studio. Its latest preflight remains 50203445922 at e9e2b0e, without the corrected client or pairing check. The local session has no injected development pair. Keep V05 open pending an authorized run with the existing keys. Do not rerun the old probe or widen branch access.

The commercial suite passed before and after adding a 64-request concurrent Worker test. Two synthetic identities each received two successful reads and two successful provisioning responses for their own workspace. All 56 excess responses returned 429 with a 60-second retry header. Resetting only the simulated read window restored both reads while writes stayed blocked. Two workspaces remained. This exercises local SQLite and deterministic bindings only. Provider capacity, binding configuration, public traffic limits and staging acceptance remain open.

### Corrected staging preflight

V05 · 2026-12-18

At 13c5d317d949731849423f3c0055b234b9457224 all nine PR jobs passed. Consolidated run 50364210337 produced artifact 17257346991. Its GitHub digest matched and scripts/verify_release.py matched 78 files against the local combined build for merge checkout 1c85fb35ea9f9c9597c595701492e3a71016d4d1.

The latest staging run is still 50203445922, a failure on unified-studio at e9e2b0e. PR checks cannot authenticate with the protected environment. No Clerk development pair is available in this session. The named client, pinned issuer, signing-key comparison and count check now share one implementation between the guarded workflow and a private terminal. The local route needs no GitHub permission changes, Cloudflare token or merge. A local pass verifies that pair only. The protected secrets remain unverified until the corrected job runs on its permitted branch.

**Owner evidence, December 18.** The owner reports pairing PASS and count PASS from `python3 -I scripts/staging_probe.py --clerk-only` with the existing development pair and corrected code on this branch. This closes the private preflight. The probe compares the pinned issuer's signing keys with the authenticated backend before checking the user count. Keep keys, counts and provider responses private. No repeat, rotation or change to branch access is needed.

Local validation of the moved code passed the 19 existing response cases, redirect rejection and ten pairing cases in scripts/test_staging_probe.py. Verified the workflow ref and step-scoped secrets, closed input refusal, invalid-key refusal before network access and Clerk-only routing with simulated input. The agent did not access private credentials.

### Bundled redistribution evidence

L01 · 2026-12-18

The [Tesseract WASM link step](https://github.com/Balearica/tesseract/blob/e20b1c6553c8f68c4bbff1feef0a64064959a427/CMakeLists.txt#L1099-L1124) names libopenlibm.a for the shared core. The [build](https://github.com/naptha/tesseract.js-core/blob/027867a5ab2e2e5b3736757b199b39e07706cf99/build-scripts/build-openlibm.sh) requests install-static. The [library and test targets](https://github.com/JuliaMath/openlibm/blob/ae2d91698508701c83cab83714d42a1146dccf85/Makefile#L56-L95) are separate. The candidate includes the library notices with the personal email omitted from the ISC line. The copyright holder, year and permission text remain. Review that omission against the [original](https://github.com/JuliaMath/openlibm/blob/ae2d91698508701c83cab83714d42a1146dccf85/LICENSE.md) before distribution. Exact object inclusion in the optimized binaries is unproven.

The OCR bundles referenced two absent LICENSE.txt files. Both now ship beside the scripts. Matched all 29 node_modules source entries across worker.min.js.map, tesseract.esm.min.js.map and jspdf.umd.min.js.map to 14 package archives verified against the upstream [Tesseract.js](https://github.com/naptha/tesseract.js/blob/v5.1.1/package-lock.json) and [jsPDF](https://github.com/parallax/jsPDF/blob/v4.2.1/package-lock.json) locks. The package versions embedded in the bundles can differ from a fresh npm installation. Added their license texts and the additional PDF component notices to the [notice](auditpilot-build/THIRD_PARTY_NOTICE.txt). For tarball URLs in [notice-sources.json](auditpilot-build/notice-sources.json), sha256 covers the member indicated by scope, including the full map for source excerpts. textSha256 covers the included section. Source maps and tarballs stay outside dist.

The jsPDF package ships an MIT license but the [bundled md5.js header](https://github.com/parallax/jsPDF/blob/v4.2.1/src/libs/md5.js) records no specific upstream license. The [derived release below](#model-provenance-and-pdf-distribution) removes that component. The original npm package still contains it. No clearance or publication implied.

The combined allowlist and tamper checks passed. Local Wrangler served the new AuditPilot footer link, notice SHA-256 969c6ea016aedbd1118e417909b74a9e8989de70fa1785a6981d7c09a7d82e94 and both referenced notices byte-for-byte. Compared with 13c5d31, only the assembled AuditPilot page and notice changed and two license files were added (80 files). All previous 21 media digests and both release locks are unchanged.

### 2026-12-18 · D07 and D08 operator reconciliation

The operator summary now distinguishes unfulfilled orders past the existing one-hour limit from mismatches in checkout, customer, payment, hold or entitlement records. Returns aggregate counts only. The [daily procedure](LAUNCH_OPERATIONS.md#daily-pilot-reconciliation) includes escalation, provider comparison and privacy review.

Local `node commercial/test-live-pilot.mjs`, `node commercial/test-api.mjs` and `node customer-browser.test.cjs` passed. The synthetic expired order triggered review, a valid early hold and properly revoked refund did not trigger mismatches, and an inconsistent active entitlement after refund triggered one workspace warning. The browser displayed the operator warning and cleared the dashboard on sign-out. No event delivery, payment, access change or provider alert configured. Counts cannot establish external settlement or detect undelivered events. Operator configuration, staffing and provider alerts remain open.

### Production and isolation findings

On 2026-12-18 the Cloudflare GET inventory covered all four listed Workers, custom domains, binding metadata and both listed D1 databases. Only efficiency-labs-staging had a D1 binding. It serves efficiencylabs.ca and uses the staging-named database. The production-named database had no matching binding in those settings. None of the four settings showed production deployment mode, both rate-limit bindings, a live Stripe binding or the designated operator subject. No row queries, secret inspection, migration or deployment. Owner-reported production marker and Clerk setup remain separate evidence. E02 lacks an isolated acceptance target and E05 lacks a verified production Worker.

Both connected Stripe contexts, including Prod, returned livemode=false. No live catalogue, webhook, receipt or payout verification was possible. Preserve the existing owner-reported product. The [owner action queue](LAUNCH.md#owner-action-queue) uses live Workbench reads without reauthorization or a new key. C07 and E05 remain open.

### D01, D02 and V02 · December 18, 2026

Matched both staging Clerk entry scripts to their npm package bytes and recorded [versions, digests and the scoped advisory review](BROWSER_DEPENDENCIES.md#development-issuer-observation-on-december-18-2026). The managed URLs redirect to versioned assets. No tenant or integrity settings changed. One moderate advisory applied to the mapped fflate package version. No affected unzipSync mappings were present in the shipped jsPDF map.

The workspace now requests the SDK telemetry opt-out. The updated customer browser fixture verified the option and passed. Signed-in traffic, additional chunks, recovery, production identity settings and provider processing remain open. No authenticated session or claim of zero provider traffic.

### C02 and D03 · private pilot disclosure · December 18, 2026

The live offer can show the approved seller name and contact to a signed-in, eligible pilot owner before checkout without embedding them in public assets or configuration responses. The server checks a version tied to the workspace, SKU, price ID, amount, currency and displayed seller fields before any Stripe request. A matching version indicates the current offer was requested. It cannot establish that a buyer read or accepted the terms.

Updated `node commercial/test-live-pilot.mjs`, `node commercial/test-api.mjs` and `node customer-browser.test.cjs` passed locally. Missing seller data disabled live checkout, a missing or stale version returned 412 and a non-cohort owner received no seller fields. The synthetic browser showed the disclosure and cleared it on a stale response. Refund handling while paused remained available without the seller setting. No seller data, new secret, checkout session or publication was configured. Legal sufficiency, approved values, final policy publication, receipts and existing hosted sessions still require owner review.

### December 18 PR evidence and C05 receipt access

At 8b9db55e09ac7c90da79fbf05c0556e47706946e all nine jobs passed across Studio 50368456031, Guide 50368456051, media 50368456069, browser 50368456044 and [release 50368456034](https://github.com/noventurous/Efficiency_labs_app/actions/runs/50368456034). Downloaded artifact 17259140752 matched GitHub SHA-256 `5d78d49a1a9254319f64e16e7ce1acb7efe9dbfac97ebfba137dd8a57d682a0a`. The release verifier matched all 80 local files for merge checkout 45df32fb53c1ddaffd6bba382ce5cacf29e349df. Browser artifact 17256859560 contained 43 packages with license metadata, none missing and zero advisories for its resolved lock. The [embedded package finding](BROWSER_DEPENDENCIES.md#bundled-browser-advisory-review) remains distinct.

After that checkpoint, C05 adds a separate [Stripe receipt](https://docs.stripe.com/receipts#receipt-urls) action for the fulfilled one-time charge. Portal invoice history alone cannot establish receipt access. Only a currently eligible workspace owner can request a link. The server rechecks the recorded order, customer, payment and latest charge. It never requests invoice creation or receipt delivery. The link is absent from history, logs and exports. The existing billing switch also disables retrieval during a pause. Refer unavailable receipts to support without a new order.

Local pilot, API and customer browser fixtures passed for the change. The synthetic owner received a no-store response. Requests for the wrong account or environment, an unfulfilled order, a mismatched customer, a missing link and an untrusted host failed. No provider call, payment, receipt download or communication. C05 and C07 still require authorized receipt and portal acceptance.

### Model provenance and PDF distribution

December 18 · L01 technical evidence. Downloaded [tessdata_best English 4.0.0](https://github.com/tesseract-ocr/tessdata_best/blob/95593f0b017280f55c77c8a40765c53336de179d/eng.traineddata) with SHA-256 `8280aed0782fe27257a68ea10fe7ef324ca0f8d85bd2fd145d1c2b560bcb66ba`. Ran [combine_tessdata -c](https://github.com/tesseract-ocr/tesseract/blob/5.5.0/src/training/combine_tessdata.cpp#L193-L211) on a disposable copy with Ubuntu Tesseract 5.5.0-1build1. The result matched **every one of the 5,199,098 bytes** in the decompressed distributor model, SHA-256 `5dc5d8d640a212c9d6184921ba103b186f50e0fed9ee716c53e6b312b400d747`. This resolves the upstream content comparison. The similarly named legacy-plus-LSTM tessdata archive has a different LSTM component.

The combined candidate now [excludes PDF encryption](AUDITPILOT_RUNTIME.md#pdf-distribution-for-the-combined-release). Compared with the original pinned jsPDF release, a six-page synthetic report with fixed file ID and creation time was identical across all 34,619 bytes. Encryption requests threw an error. The updated build passed the existing allowlist and tamper checks. Chromium exported the AuditPilot sample under the candidate CSP with no external requests and recognized the synthetic OCR input. The JS distribution and third-party notice are the only changed media files. Neither package lock changed.

OpenLibm remains a review decision. In the pinned [source list](https://github.com/JuliaMath/openlibm/blob/ae2d91698508701c83cab83714d42a1146dccf85/src/Make.files#L63-L74), 16 complex math files carry the relevant ISC credit. The four optimized WASM files lack a name section. Absence from named exports cannot rule out internal linkage. Retain the draft notice and obtain review of the omitted email, attribution and overall distribution before publication. The approved hash now excludes the unmodified npm bundle from the combined build.

### Production configuration safeguards

December 18 · D02, C02 and E05. The production account boundary enforces the agreed audience. Required rate limiting needs separate callable bindings before sign-in or customer requests. New pilot checkout also requires Professional to be the sole enabled product and checks the two review tables, current view and nine guard triggers from migrations 0009–0012. This is a read of schema names only. It neither validates definitions or migration history nor enables retention. Health reports `restricted` when billing or webhook switches are set. Use the authenticated account and provider records to determine availability.

Local `node commercial/test-live-pilot.mjs` and `node commercial/test-api.mjs` passed. Wrong audience, missing bindings and a shared binding blocked account configuration and access. In the in-memory database, a missing withdrawal guard or additional enabled SKU blocked both the offer and the checkout request before any provider call. The signed refund fixture still revoked access during a sales pause with a missing read limiter. No real D1 data or settings changed. Inspect the actual namespace IDs, schema, deployment boundary, flags and provider settings privately before live acceptance.

### December 18 · E01 and B06 workspace navigation

The customer fixture passed against the combined build. Keyboard activation moved focus to the billing heading, then Tab reached its first available control. The first-review action focused the project field. Incomplete task evidence focused the missing field. Saving a task moved focus to its new lane and cancelling returned focus to its edit button. Expired access offered retained reports without editing instructions. Inspected the first-review panel at 320 and 1280 pixels. The existing account and task width checks passed. This covers simulated identity and Chromium only. Isolated acceptance, assistive technology review and independent review of the methodology remain open.

### December 18 · release checkpoint and D01 provider evidence

PR head df33198b7ca8117475584e653f4c1713ae079efc passed nine jobs across Studio 50371614879, Guide 50371614948, media 50371614932, browser 50371614912 and [release 50371614902](https://github.com/noventurous/Efficiency_labs_app/actions/runs/50371614902). Artifact 17261070358 matched GitHub SHA-256 `d7593f61ec442660da6411b787ae43df0f0463719ea8c80703eed2e174d21081`. All 80 files matched the local combined build for checkout 7a38fe5c1b157e2e4df00c1e6323574bda760fa9.

The subsequent notice appears in the initial account HTML above the identity widget. It points to the existing privacy wording and the Privacy Officer. The policy text is unchanged. In the local combined build, both links reached their respective headings at 390 and 1280 pixels with external requests blocked. This establishes static access to the disclosure. It does not delay third-party requests until acknowledgement or establish consent.

The [provider review](LAUNCH_OPERATIONS.md#service-provider-review) distinguishes the public terms from the GET results for both D1 databases. Replication was disabled and neither response established a country. No records accessed. Account-specific agreements, foreign processing inventory, authenticated traffic and adequacy of notice still require review.

### Isolated acceptance boundary

December 18 · E02, B05 and D02. The preceding PR head 26fdcade15a9ec0a30d9b82e74e3c2785c5eefa9 passed all nine jobs across Studio 50372597167, browser 50372597221, Guide 50372597195, media 50372597059 and [release 50372597080](https://github.com/noventurous/Efficiency_labs_app/actions/runs/50372597080). Artifact 17260726863 matched GitHub SHA-256 `dff0e72735c0dbc5467694572a30154b4c6adee1f28b1f2a24605ffdc6521edd` and all 80 local files for merge checkout ac8fd9464731f98f7a6a3d9390b129381540c7e9.

**Provider evidence.** The owner authorized one no-cost creation attempt for the empty, unbound `efficiency-labs-acceptance` D1. Cloudflare rejected the POST with HTTP 401, code 10000, missing D1 write scope. A complete GET inventory immediately afterward returned two databases and zero exact matches. The authorization is spent. No retry, migration, binding or deployment. Zero Trust was available with zero Access applications listed. The owner reports private setup pending. See the [owner queue](LAUNCH.md#owner-action-queue).

**Local evidence.** Wrangler 4.171.0 applied the 12 shared migrations and the separate acceptance SQL in disposable storage. One fixture marker, zero production markers, zero accounts and zero enabled products. The disabled [template](../wrangler.acceptance.example.json) returned an empty 403 with private no-store caching for /, /customer.js, /api/config and /api/health. The existing pilot fixture verified signature, audience, expiry, separate Clerk authorization, asset credential removal, database isolation and disabled commerce. The customer browser fixture passed on the combined build. Chromium with intercepted origins confirmed both API requests carried a synthetic cookie only on the acceptance hostname, with a separate bearer token on the account request. This does not establish remote enforcement, provider limits, managed sign-in or recovery.

### December 18 · sales pause and operator verification

D07, D08 and E05. The private production summary reports the new checkout switch separately from the local signed webhook configuration. Buyer eligibility no longer implies a global sales pause. The [reconciliation procedure](LAUNCH_OPERATIONS.md#daily-pilot-reconciliation) covers outstanding hosted sessions and independent delivery checks. Existing checkout, receipt and signed event gates are unchanged.

Local API and pilot fixtures passed. A non-operator received 403. Missing sales and signing settings returned unknown and incomplete. During a simulated pause the operator saw off and configured, and a signed refund still revoked access. Chromium verified both operator indicators and the workspace-specific buyer message in the combined build. No Stripe call, live event or production setting was used. The [Stripe session example](https://docs.stripe.com/api/customer_portal/sessions/create) matches the existing portal URL path. Actual portal settings and access remain open.

### Production D1 migration gap

December 18 · E05, D05 and C02. The owner authorized one metadata SELECT through the [D1 query API](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/query/). The exact production database name resolved once. Cloudflare reported **70 rows read, zero written, unchanged**. Only migration history, deployment boundary, product configuration and schema metadata were read. This authorization is spent.

- All eight recorded [migration names](migrations) matched 0001–0008 in order. All 24 expected application and migration objects were present by type and name. No fixture marker. The production marker matched the expected public site and Clerk origins. Five products, all disabled, with Professional set to one-time payment. This establishes configuration metadata only. Stored SQL definitions, account contents, live issuer sessions and deployed bindings were outside the query.
- All 14 additional objects expected from 0009–0012 were absent. New paid checkout remains blocked. No production Worker binding was verified in the [earlier inventory](#production-and-isolation-findings).
- Local Wrangler 4.171.0 rehearsed the upgrade in disposable D1 with migrations 0001–0008, a synthetic production marker and the disabled catalogue. Applying only 0009–0012 preserved the prior 24 object definitions, marker and five product rows. The 14 additional objects appeared, both review tables were empty, and foreign key and SQLite integrity checks passed. No tracking was activated. The [migration review](LAUNCH_OPERATIONS.md#production-migration-review) records the decision boundary.

### OCR library attribution

December 18 · L01 and D03. All four Tesseract core WASM files and four corresponding JavaScript wrappers in the locked npm package matched the [pinned source release](https://github.com/naptha/tesseract.js-core/tree/027867a5ab2e2e5b3736757b199b39e07706cf99) byte for byte. Each wrapper's embedded binary also matched its standalone WASM. The native notice files in the downloaded dependency archives matched the raw digests in [notice-sources.json](auditpilot-build/notice-sources.json).

The [wasm32 source selection](https://github.com/JuliaMath/openlibm/blob/ae2d91698508701c83cab83714d42a1146dccf85/src/Make.files#L31-L78) includes 16 files with the disputed credit. Searched for direct identifiers for cpow, cacos, cacosh, casin, casinh, catan, catanh and clog, including float variants. Found none outside those files in the other 143 selected src files, three bsdsrc files or 1,801 native source and header files scanned across the core, Tesseract, Leptonica, giflib, libjpeg, libpng, libtiff, libwebp and zlib archives. This is a source scan. Compiler-generated references, macros and final link selection remain unproven. Neither binary equivalence nor this scan substitutes for a linker map.

Additional licence references in libjpeg's ansi2knr.c converter and twelve libpng contrib/gregbook example files fall outside the listed [JPEG library sources](https://github.com/LuaDist/libjpeg/blob/6c0fcb8ddee365e7abc4d332662b06900612e923/CMakeLists.txt#L30-L41) and [PNG library sources](https://github.com/glennrp/libpng/blob/a37d4836519517bdce6cb9d956092321eca3e73b/CMakeLists.txt#L469-L491). The [core build](https://github.com/naptha/tesseract.js-core/blob/027867a5ab2e2e5b3736757b199b39e07706cf99/build-scripts/build-libpng.sh) disables PNG tests.

Keep the [draft notice](auditpilot-build/THIRD_PARTY_NOTICE.txt#L766) intact pending review. The reviewer must decide whether retaining the holder, year and permission text while omitting the contact email satisfies the [upstream credit](https://github.com/JuliaMath/openlibm/blob/ae2d91698508701c83cab83714d42a1146dccf85/LICENSE.md). Include the [model and modified PDF evidence](#model-provenance-and-pdf-distribution) in the same decision. Distribution remains on hold.

**Decision record, 2026-12-22.** The shipped notice reproduces the OpenLibm MIT grant with the Julia Project copyright and year, the BSD/ISC and public-domain notes, and the other bundled components' license texts (jsPDF MIT, tesseract.js and tesseract.js-core Apache-2.0, eng model data with the tessdata_best license). The only omission is the upstream OpenLibm contact line, which the notice explicitly labels; the MIT operative condition (copyright and permission notice) is present. Recommended decision: accept the notice as compliant, because the omitted contact line is not part of the permission notice. The independent reviewer's legal sign-off remains the one unresolved licensing decision. The modified jsPDF bundle carries an in-file modification comment; MIT does not require a separate change notice, so no notice change is recommended. The standalone AuditPilot deployment serves no notice at the reviewed path, so the reviewed package must be republished there separately.

### December 18 PR release and preview incident

Draft PR #2 head 6786b3753c3d9e1529236c2253650bbc7395334d passed nine GitHub jobs across [Studio 50377004284](https://github.com/noventurous/Efficiency_labs_app/actions/runs/50377004284), browser 50377004407, Guide 50377004362, media 50377004317 and [release 50377004374](https://github.com/noventurous/Efficiency_labs_app/actions/runs/50377004374). The full-guide job failed to connect to GitHub during checkout on two runners. Only that job was retried. It passed as job 155421416207. Artifact 17263365393 matched GitHub SHA-256 `b20766e8f8ca7ad74098d779271954cd47f1d4c277115415c91254fbca0cea79`. All 80 files matched the local combined build for merge checkout fb07b98ce708b46044ef509b6ddef41c87888df0.

P01 reopened after an [unexpected automatic preview](INFRASTRUCTURE.md#december-18-build-change) on efficiency-labs-staging. The external Cloudflare check failed. The exact preview had one failed build and zero deployments. No new parent version or deployment appeared. The pre-push inspection covered triggers and existing previews but missed previews_enabled on the Worker. Future checks include this setting. Do not retry the external build.

### Offline recovery comparison

December 18 · D05 and B08. The [runbook](RECOVERY.md) now keeps local import and export in a single private working directory. Wrangler 4.171.0 refused the import storage flag on export. Separate disposable staging and paused production fixtures both passed the new offline comparison after local import and export. Reinstated access on a held payment, a changed hold timestamp and a changed index were rejected. An attempted database attachment was denied without creating a file. Only result stages and comparison time were printed. No real export, customer records, notices or retention activation. Timing the real drill, verifying the source and reconciling provider events remain owner-gated.

### December 18 · private account browser policy

D01, D02 and V02. Chromium rendered the combined customer page at both /customer and /customer.html through the acceptance handler with a synthetic Access signature and simulated Clerk. The [report-only policy](BROWSER_DEPENDENCIES.md#clerk-script-integrity) preserved the enforced header, excluded API and asset responses and produced no violations on fixture sign-in rendering. A deliberate inline script ran and generated a local script-src-elem report. All browser traffic was intercepted with zero unexpected requests. Actual managed scripts, sign-in, recovery and provider origins still need isolated review. No production header or reporting endpoint changed.

### December 18 · isolated workspace access

B05, B06, B08, D07 and E02. In disposable local Wrangler D1 the [fixture session](STAGING.md#isolated-workspace-fixtures) used the acceptance handler and two synthetic signed identities. Independent owners could not export each other's work. The second owner could read the first assessment and task only while a member. Revoking membership through the owner endpoint denied protected reads and writes. Expiry preserved owner history and export while preventing edits. Revocation denied protected routes, left the grant state in the owner export and cleared the single expected operator exception. No checkout, billing customer, payment event or retention rows were created.

The isolated section of the existing pilot fixture passed with the changed schema. A separate local early stop from shared left two owners, one revoked member, zero enabled products and zero visible grants. No shared migration or customer route changed. Remote evidence still requires the private target and authorization.
