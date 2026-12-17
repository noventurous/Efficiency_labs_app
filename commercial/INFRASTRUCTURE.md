# Infrastructure register

Verified 2026-12-17 UTC using the owner dashboard, Cloudflare GET responses and GitHub PR #2 checks at 4e388389dbcf1248b7f1a2c27871818770ceace1. Recheck before pushing. A resource name is never evidence of isolation.

| Worker | Customer exposure and bindings | Effect of a launch-policy-review push | Latest listed deployment (UTC) |
|---|---|---|---|
| efficiency-labs-staging | Production custom domain efficiencylabs.ca. D1 DB, assets, identity, operations and Stripe test configuration present. Treat as customer-facing. | No Workers Builds trigger or Worker Preview found. No GitHub deployment job for this branch. | Dec 14 21:29 |
| patient-rice-ad16 | Production custom domain auditpilot.efficiencylabs.ca. No bindings returned. | Separate Worker Preview for launch-policy-review has auto_build=true and auto_delete=true. Production deploy targets main. Independent unified-studio preview also auto-builds. | Nov 22 22:10 |
| efficiency-labs-app | workers.dev endpoint. No custom domain or bindings returned. No evidence it serves either customer hostname. Other consumers unknown. | Non-main wildcard except main runs npx wrangler versions upload. Version URLs enabled. No separate Worker Preview listed. Production deploy targets main. | Nov 23 03:02 |
| elabs | workers.dev endpoint. Separate noventurous/ELabs repository. | No connection to this branch. | Not queried |

## P01 — two independent development builds

- GitHub reported two failed Workers Builds on December 16 at 17:58 UTC. Build 2baf4175-c0da-4881-9cd2-903cb5058a13 used the current non-main version-upload trigger on efficiency-labs-app. Build 42bd95af-bb7a-4159-94bd-706fd83aef41 used npx wrangler preview on patient-rice-ad16. No corresponding customer production deployment was listed. Failure status alone cannot guarantee future isolation or diagnose command failure.
- The historical AuditPilot trigger lookup returned 404. The separate builds/workers/{script_tag}/previews endpoint confirmed the active branch association. Its latest preview deployment lookup failed. Preview content and access controls remain unverified. The account Access application list returned zero apps. No claim that the preview is currently reachable.
- No automatic GitHub Pages production publishing from the development branch was found. The live main Pages workflow still publishes the repository root. Local safeguard b1b4522 has no effect on main. Neither the Pages restriction nor a successful Git dry run controls Cloudflare Git integrations.
- Hold pushes. The narrow remedy is to exclude this branch from the efficiency-labs-app non-main build and disable automatic builds for the existing AuditPilot launch-policy-review preview, confirming it cannot be recreated automatically. If the dashboard cannot restrict a single branch, escalate the broader preview-build setting for separate approval. Preserve main triggers, unified-studio behavior, Git connections, deployments, custom domains, routes, payment settings and databases. Do not remove Workers. Re-read both effective controls before pushing.
- The legacy version upload appears redundant for serving the two verified sites. This does not establish that the Worker itself is unused. No infrastructure change authorized or performed.

References: [PR checks](https://github.com/noventurous/Efficiency_labs_app/pull/2/checks), [Cloudflare branch controls](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/), [version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/).
