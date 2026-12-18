# Infrastructure register

Baseline verified 2026-12-17 UTC using the owner dashboard, Cloudflare GET responses and GitHub PR #2 checks at 4e38838 and 699ec86. Build triggers updated December 18. Recheck before pushing. A resource name is never evidence of isolation.

| Worker | Customer exposure and bindings | Effect of a launch-policy-review push | Latest listed deployment (UTC) |
|---|---|---|---|
| efficiency-labs-staging | Production custom domain efficiencylabs.ca. D1 DB, assets, identity, operations and Stripe test configuration present. Treat as customer-facing. | Main deployment trigger plus automatic non-production previews. The development preview first appeared with auto_build=true. Hold pushes pending verified exclusion. | Dec 14 21:29 |
| patient-rice-ad16 | Production custom domain auditpilot.efficiencylabs.ca. No bindings returned. | Separate Worker Preview for launch-policy-review has auto_build=false and auto_delete=true. Production deploy targets main. Independent unified-studio preview also auto-builds. | Nov 22 22:10 |
| efficiency-labs-app | workers.dev endpoint. No custom domain or bindings returned. No evidence it serves either customer hostname. Other consumers unknown. | Wildcard excluding main and launch-policy-review runs npx wrangler versions upload. Version URLs enabled. No separate Worker Preview listed. Production deploy targets main. | Nov 23 03:02 |
| elabs | workers.dev endpoint. Separate noventurous/ELabs repository. | No connection to this branch. | Not queried |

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
