# Infrastructure register

Baseline verified 2026-12-17 UTC using the owner dashboard, Cloudflare GET responses and GitHub PR #2 checks at 4e38838 and 699ec86. Build triggers updated December 18. Recheck before pushing. A resource name is never evidence of isolation.

| Worker | Customer exposure and bindings | Effect of a launch-policy-review push | Latest listed deployment (UTC) |
|---|---|---|---|
| efficiency-labs-staging | Production custom domain efficiencylabs.ca. D1 DB (`ACCEPTANCE_DB` unexpectedly added in version 22, Dec 20 UTC), assets, identity, operations and Stripe test configuration present. Treat as customer-facing. | Main deployment trigger plus automatic non-production previews. The development preview first appeared with auto_build=true. Hold pushes pending verified exclusion. | Dec 20 16:19 dashboard |
| patient-rice-ad16 | Production custom domain auditpilot.efficiencylabs.ca. No bindings returned. | Separate Worker Preview for launch-policy-review has auto_build=false and auto_delete=true. Production deploy targets main. Independent unified-studio preview also auto-builds. | Nov 22 22:10 |
| efficiency-labs-app | workers.dev endpoint. No custom domain or bindings returned. No evidence it serves either customer hostname. Other consumers unknown. | Wildcard excluding main and launch-policy-review runs npx wrangler versions upload. Version URLs enabled. No separate Worker Preview listed. Production deploy targets main. | Nov 23 03:02 |
| elabs | workers.dev endpoint. Separate noventurous/ELabs repository. | No connection to this branch. | Not queried |

## Current service evidence

Inspected 2026-12-18 17:46–18:04 America/Edmonton. Read-only provider metadata, public HTTP, archived GitHub artifacts and an isolated dry build. All three project Workers have their own enabled `<worker>.elefficiencylabs.workers.dev` address. The customer domains below are custom domains. No additional zone routes or schedules were listed for them. Email triggers could not be established. Each active version took 100% of traffic and exposed no source revision tag. Previous versions are recovery candidates only. Verify full IDs, bindings, schema, asset compatibility, affected domains and access controls privately before any separately approved rollback.

| Worker and role | Current and previous version · local date and time | Evidence and limitations |
|---|---|---|
| efficiency-labs-staging · customer site | 4ccd78bf, Dec 14 15:29 Wrangler. Previous 8e6ecc5f Dec 11 17:00. 20 deployments. | efficiencylabs.ca, version URLs off. Logs and traces off. Preserve through separately reviewed cutover. |
| patient-rice-ad16 · separate free preview | 4a525793, Nov 22 16:10 dashboard. Previous 9805bd11. Two deployments. | auditpilot.efficiencylabs.ca, version URLs off, logs and traces off. No bindings or secret names returned. Keep running. The standalone copy still exposes purchase links. |
| efficiency-labs-app · legacy build target | ebfcfc78, Nov 22 21:02 Wrangler. Previous ceaad52c. 34 deployments. | Version URLs and logs enabled, traces off. No project customer domain, binding or secret name returned. No identified launch dependency. Check other consumers before considering a change. |
| elabs · separate repository | Outside project scope | noventurous/ELabs. No dependency identified. Leave untouched. |

For the first row only, DB points to efficiency-labs-staging. ASSETS is bound. APP_ORIGIN is its workers.dev origin. AUTH_AUDIENCE is efficiency-labs-api. A development AUTH_ISSUER matches the test CLERK_PUBLISHABLE_KEY. ACCOUNTS_ENABLED and STRIPE_TEST_ENABLED are true and OPERATIONS_ENABLED is false. STRIPE_TEST_PRICE_PROFESSIONAL and STRIPE_TEST_PRODUCT_PROFESSIONAL are present. Secret names are STRIPE_TEST_SECRET_KEY, STRIPE_TEST_SUBJECT and STRIPE_TEST_WEBHOOK_SECRET. No values were retrieved. No production mode, live billing configuration, rate-limit bindings, operator subject, script integrity or retention settings were evident. Missing DEPLOYMENT_MODE defaults to staging. Names alone cannot verify credentials or a complete payment path.

Only efficiency-labs-staging and efficiency-labs-production databases were listed. Neither is a fixture target. No Worker binding to the latter was found. See [production migration state](ACCEPTANCE.md#production-d1-migration-gap). No efficiency-labs-acceptance Worker or Access applications appeared. No equivalent verified private environment was identified. See [isolation plan](STAGING.md#isolated-acceptance).

**December 21 owner update.** The owner reports creating the `efficiency-labs-acceptance` D1, applying all 12 migrations and installing/verifying the safety marker. The [December 21 independent verification](ACCEPTANCE.md#december-21--private-access-and-isolation-verification) confirms the dedicated acceptance database metadata (18 tables, read replication disabled), 12 migrations in order, one marker row and zero records in all customer, billing, privacy and retention tables by one read-only SELECT. No acceptance Worker, Access application or deployment was found. Do not recreate the D1 or replay migrations. The local ignored `wrangler.acceptance.json` carries the acceptance database ID with routes, workers.dev and preview URLs disabled and accounts/operations off. Before any push, recheck the Worker builds trigger and preview exclusion described below.

## December 21 preview-exclusion authorization outcome

2026-12-21 12:26 America/Edmonton. The owner authorized one Cloudflare API PATCH of `{"auto_build":false}` exclusively for the existing `launch-policy-review` preview on `efficiency-labs-staging`, after verifying the account, Worker and preview identifiers and with a readback; no build or deployment. The existing Wrangler OAuth session was refreshed locally and used only for read-only verification.

- **Account and Worker verified.** GET `/accounts` returned one standard account. GET `/accounts/{account_id}/workers/scripts` returned four Workers including `efficiency-labs-staging`, with its immutable Worker tag. Both match the established account.
- **Workers Builds reads denied.** GET `/builds/workers/{worker_tag}`, `/triggers` and `/previews` each returned HTTP 403 (code 10000, authentication error). The refreshed OAuth scopes do not include Workers Builds Configuration. The `launch-policy-review` preview identifier and current `auto_build` value therefore could not be read or verified.
- **No PATCH sent.** The authorized request targets `/accounts/{account_id}/builds/workers/{worker_tag}/previews/{preview_id}`. Because the preview identifier was unverified, the PATCH was not attempted; no build, retry or deployment was triggered and no Worker setting changed. Cloudflare's Builds API requires a user-owned API token with Account permissions Workers Builds Configuration: Edit and Workers Scripts: Read, and selects the Worker by immutable tag rather than name. The preview identifier stored in the December 17 local guard snapshot belongs to `patient-rice-ad16` and must not be reused here.
- **P01 remains open.** The exclusion is still unverified. Recheck the build configuration, triggers and previews before any push. Owner next step: disable automatic builds for only the existing `launch-policy-review` preview in the dashboard, or authorize a narrowly scoped user-owned token supplied locally, never in chat.

## December 21 private Access and isolation checks

2026-12-21 America/Edmonton. GET-only Cloudflare API metadata through the existing Wrangler OAuth session, one read-only SELECT on only `efficiency-labs-acceptance`, and unauthenticated public HTTPS probes. No deployment, binding edit, migration, Access change or provider write.

- **Workers inventory.** Four Workers only: `efficiency-labs-app`, `efficiency-labs-staging`, `elabs` and `patient-rice-ad16`. No `efficiency-labs-acceptance` Worker exists.
- **Access.** GET `/accounts/{id}/access/apps` returned zero applications (`total_count: 0`). Some Zero Trust endpoints returned 403 with this OAuth scope, so the account list alone is not the sole proof. Unauthenticated GETs to `https://efficiency-labs-acceptance.elefficiencylabs.workers.dev` returned plain HTTP 404 text/plain for `/`, `/customer`, `/policies`, `/api/health`, `/api/config`, `/checkout` and `/assets/does-not-exist`, with no Access redirect or challenge. The exact hostname is not protected; the owner-reported amended Access policy is not verified.
- **Customer-facing staging Worker defect.** Current version 22 (`73009d36-a64b-4e88-b615-7598e374b6e5`) was deployed from the dashboard on 2026-12-20 16:19:27 UTC and added D1 binding `ACCEPTANCE_DB` pointing to `efficiency-labs-acceptance`. Prior version 21 (`4ccd78bf`) did not have it. The Worker still serves `efficiencylabs.ca` with its staging database `DB`, development Clerk issuer/key and sandbox Stripe settings; no rate-limit bindings or live Stripe secret names were returned. The acceptance database currently holds zero customer rows, but the binding violates environment separation and must be removed by the owner.
- **Public probes.** `https://efficiencylabs.ca` returned 200 for `/`, `/customer` and `/methodology`; `/api/health` returned 200 with `commerce: disabled`; `/api/config` returned 503 `identity_not_configured`; `/policies` returned 404. This matches the staging-configured public behavior and does not verify the owner-reported production Clerk login.
- **Workers Builds.** Read-only Workers Builds API requests returned 403 with the current OAuth scope. P01 preview exclusion remains unverified; no push was attempted.

### Public release match

[Run 49181115945](https://github.com/noventurous/Efficiency_labs_app/actions/runs/49181115945) for unified-studio e9e2b0e9423dd2f73e630016443e916b55f23896 produced artifact 16704640738, archive SHA-256 `e923ed420cd6ca5cf965ac7ae1d1e0b1eb6cefa502e9b28898f97c576adc2735`. Of 74 dist files, _headers and .nojekyll were outside the HTTP comparison. 56 resources matched exactly. The other 16 HTML responses each differed only by a 367-byte Cloudflare Insights insertion. Review actual analytics, third-party traffic, policy disclosure and CSP under D01 before publication.

The single JavaScript module retrieved for 4ccd78bf matched a local Wrangler 4.171.0 dry build of that source with jose 6.2.15, 94,395 bytes, SHA-256 `eca655c1b6d59d460ecf0042171e6f97f6e50d48741f93ffd4d3e42d8f4fb654`. This establishes content correspondence. The original upload procedure, configuration and exact archive provenance remain distinct. At the apex /api/config returned 503 identity_not_configured due to the origin mismatch. /api/health returned 200 with a constant disabled commerce label. It cannot certify switch state. /policies returned 404. Account and methodology pages carried staging text.

On the separate AuditPilot site seven of eight source files matched recovered hashes. The root HTML differed. Its config contained four Stripe purchase URLs and the application still accepted a browser-paid flag and URL return. The integrated public /auditpilot/ copy had zero configured purchase links. No link was opened or payment session created during inspection. Check independent availability privately in [Stripe](LAUNCH.md#owner-action-queue).

### Repository and failed builds

[Branch references](ACCEPTANCE.md#execution-checkpoint) agree with the sole open pull request. Nine GitHub workflow registrations were listed. Studio, browser dependency, Field Guide, AuditPilot runtime and combined candidate workflows cover the PR and integration. Protected staging preflight is restricted to unified-studio and manual dispatch. Its failed [run 50203445922](https://github.com/noventurous/Efficiency_labs_app/actions/runs/50203445922) explains a staging environment record without deploying. The main Pages job last showed 6cbc3030. Two historical recovery workflow registrations had no file in the inspected branch trees. Reconcile again before any publication.

All three project Workers associate main at root with `npx wrangler deploy`. The two efficiency-labs Workers specify no build step. patient-rice-ad16 specifies literal `build`. Its latest launch-policy-review and unified-studio previews stopped at the build step with a missing command indication and zero preview deployments. The customer site's preview at 6786b37 stopped during `npx wrangler preview` with a missing configuration diagnostic and zero preview deployments.

Of 123 builds listed for efficiency-labs-app, latest 2baf4175 on 4e388389 failed at `npx wrangler versions upload`. Its complete 48-line log identified a missing entry point or asset directory. That root has only an explicitly named local Wrangler configuration. No direct effect on the two custom domains was identified. Keep these builds stopped. Adding an auto-discovered root configuration could enable unintended publishing. The branch exclusions and approvals remain essential.

## December 18 build change

Cloudflare listed a Workers Builds trigger created at 19:50:30 UTC for efficiency-labs-staging and Efficiency_labs_app. It includes only main and has a Wrangler deployment command. At 19:58 UTC the Worker build list was empty and the latest of the ten returned deployments was December 14 at 21:29 UTC. The trigger is a future publishing risk. Its presence alone does not establish a deployment or who created it. Keep main frozen and review it alongside the existing Pages job and other production triggers. Do not test it with a push.

At 19:58:50 UTC the development push at 6786b37 triggered a separate preview build. Pre-push GETs had shown only the main trigger and no previews on this Worker. That check missed the Worker-wide [preview build setting](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/). After the push, the build configuration showed previews_enabled=true with an automatic launch-policy-review preview. The command was a Wrangler preview. The only preview build stopped with failure. The matching preview deployment list was empty. The latest parent Worker version and deployment remained December 14. Keep the failed build stopped.

### Development push safeguard

Use GET under `/accounts/{account_id}`. Resolve the Workers via `/workers/scripts`. For each relevant Worker inspect `/builds/workers/{script_tag}`, `/builds/workers/{script_tag}/triggers` and `/builds/workers/{script_tag}/previews`. Check complete results and exact repository, production branch and development branch identities. Keep private identifiers, build credentials, environment values and logs out of the record.

- Check all legacy includes and exclusions, deployment commands and GitHub jobs. A main-only deployment rule cannot exclude a separate preview.
- Where previews_enabled is true, require one exact branch preview with auto_build=false. An empty list leaves the first push exposed. Treat an active branch preview, missing configuration, incomplete list or changed repository identity as a blocker.
- Recheck before a push following any reconnection or branch recreation. A branch exclusion does not restrict manual builds, retries, deploy hooks or another branch. Never trigger a build to test the exclusion.

## P01 — development exclusions verified on December 17

The owner ran the approved local script. Independent GET comparisons before and after pushing 699ec8659c3ba400d92520cce0137082ff9ac356 showed only the two expected changes from the original snapshot. The version-upload exclusion list on efficiency-labs-app changed from main alone to main and launch-policy-review. Only the existing AuditPilot launch-policy-review preview changed auto_build from true to false. Reversal requires separate authorization.

Both production triggers, repository associations, listed bindings, workers.dev settings, deployment histories (10 and 2 entries), custom domains and empty zone route list matched the snapshot. GitHub reported only Actions checks. Browser GETs for both customer homepages returned 200 with unchanged HTML hashes. This verifies homepage availability only.

Recheck before pushing, especially after reconnecting the repository or recreating a branch. These exclusions do not establish private preview access. Manual builds, deploy hooks, retries, main and other branches remain outside the authorization.

## Historical baseline before correction

- GitHub reported two failed Workers Builds on December 16 at 17:58 UTC. Build 2baf4175-c0da-4881-9cd2-903cb5058a13 used the current non-main version-upload trigger on efficiency-labs-app. Build 42bd95af-bb7a-4159-94bd-706fd83aef41 used npx wrangler preview on patient-rice-ad16. No corresponding customer production deployment was listed. Failure status alone cannot guarantee future isolation or diagnose command failure.
- The historical AuditPilot trigger lookup returned 404. The separate builds/workers/{script_tag}/previews endpoint confirmed the active branch association. Its latest preview deployment lookup failed. Preview content and access controls remain unverified. The account Access application list returned zero apps. No claim that the preview is currently reachable.
- No automatic GitHub Pages production publishing from the development branch was found. The live main Pages workflow still publishes the repository root. Development safeguard b1b4522 has no effect on main. Neither the Pages restriction nor a successful Git dry run controls Cloudflare Git integrations.
- The legacy version upload appears redundant for serving the two verified sites. This does not establish that the Worker itself is unused.

References: [PR checks](https://github.com/noventurous/Efficiency_labs_app/pull/2/checks), [Cloudflare branch controls](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/), [version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/).
