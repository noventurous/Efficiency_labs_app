# Efficiency Labs unified release

Open-preview release: no payment required. Field Guide is a streamlined adaptation of the uploaded AI Systems Architect Interactive Portfolio, not a full migration of the original React/Three.js bundle. The source upload remains unchanged. All numerical benchmark claims omitted from the adaptation. 

## Implemented
Unified outcome-led home, five guide themes, ten-control assurance workflow, local saved initiatives, evidence/risk registers, cost modeling and comparisons, decisions, history, print-to-PDF, CSV and text reports, JSON backup export, browser-only usage counts, published scoring methodology. Portfolio preview preserved. Existing readiness page retained as legacy; not linked from the public home because it contains unsupported claims. 

## Launch gates
- Browser/keyboard/mobile tests and independent methodology review; restore/import, richer formatted reports and feature tier validation.
- Original Field Guide full module/source migration and provenance review.
- AuditPilot Worker source recovery and integration; do not invent working paid features.
- Authentication and durable customer storage, server-side purchase entitlements, Stripe signed webhook, event deduplication, refunds/cancellations, end-to-end sandbox test and deployment. No keys in repo. Checkout disabled. 
- Real customer conversion measurement only after consent/privacy review; existing counters are local and not business analytics.
- Verify Cloudflare build configuration before replacing Worker; existing GitHub Pages workflow deploys main. 

Second iteration: stricter evidence taxonomy, backup import validation, local metrics export, milestone and benefits tracker, original detailed readiness scorecard retained with unsupported 88% statement removed, interactive inference teaching model reinstated. All preview tiers remain ungated and no paid product is sold.


Release increment: full six-feature Field Guide imported from the public AI-Architecture-Field-Guide repository, source blob 508928e9c0a5a66865ba07aafb509f4a4df196e6. Simulation disclosures and high-risk claims revised, direct links to the assurance workspace added, React/Babel/Lucide pinned. Original guide remains unchanged in its separate repository. Full browser validation pending. Fixed simulator regression locator to assert actual FP8 price (CA$0.78).


AuditPilot recovery: one-time, branch-only GitHub Actions importer compares SHA-256 hashes against the eight user-recovered public assets before importing. All Stripe links and URL-based entitlements disabled; no secrets, no live changes. Browser gate covers sample score, filtering, CSV, stale data, client workspaces and payment bypass. OCR/PDF end-to-end and payment fulfillment are separate release gates.


Commercialisation work: see COMMERCIALISATION.md for the authoritative evidence-based checklist. All three development preview CI jobs passed (47743013844). Foundation increment adds a disabled-by-default product catalog, versioned SQLite-compatible D1 migration, schema tests, and static artifact allowlist. No live D1, identity provider, payment integration or deployment yet. The original GitHub Pages workflow uploaded the entire repository; this branch now packages only explicitly allowed public assets. The public Git repository itself is not a confidentiality boundary. Future paid functionality must be enforced server-side and secrets excluded from all commits.
