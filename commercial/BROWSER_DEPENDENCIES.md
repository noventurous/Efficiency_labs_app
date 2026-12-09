# Browser dependency review — initial inventory

Scope: observed external executable entry points in Field Guide, AuditPilot and customer workspace. No changes to customer-facing assets. Not a full network or licence compliance audit.

| Dependency | Current source | Status |
|---|---|---|
| React / React DOM | unpkg 18.3.1 | Pinned direct version; registry audit added |
| Babel standalone | unpkg 7.26.10 | Pinned; in-browser JSX compilation should move to build |
| Lucide | unpkg 0.468.0 | Pinned direct version; registry audit added |
| Tailwind Play CDN | cdn.tailwindcss.com, no version | Development-only CDN; replace with precompiled CSS |
| Tesseract.js | jsDelivr 5.1.1 | Pinned entry; nested worker, WASM and language resource versions require network trace |
| jsPDF | jsDelivr 4.2.1 +esm | Pinned entry; CDN-generated imports/transitives require network trace |
| Clerk UI / JS | configured issuer, major versions 1 / 6 | Managed runtime not fully pinned; review actual tenant response and supported upgrade path |

Automated checks verify the known pinned entry points against the audit-only manifest, resolve registry dependencies without executing install scripts, record versions/license/integrity metadata, and fail a separate CI gate on high/critical npm advisories. The resolved lock and audit/license reports are retained as CI evidence (14 days); no package is installed into the deployed site. npm resolution may differ from actual CDN bytes, optional modules and runtime resources. Missing licence metadata requires manual review; licence identifiers do not establish notice compliance. No scan clearance until results are inspected. Add exact runtime network provenance and licence texts/notice obligations before release. Do not use a green scan to claim full coverage.

Migration sequence:
1. Capture baseline six-module functionality, downloads and responsive styles.
2. Compile Tailwind CSS and JSX in a reproducible build; preserve source and existing preview/deployment workflows; pin artifacts and verify offline rendering.
3. Pin or self-host compatible React/Lucide and OCR/PDF resources after review; test real OCR and PDF exports. Retain required notices.
4. Observe Clerk sign-in, recovery and session flows in staging with synthetic accounts and map actual required origins.
5. Test a route-specific report-only CSP in staging without external report collection, then enforce only after observed violations are resolved. Keep payment and authentication flows intact.

Tailwind documentation: https://v3.tailwindcss.com/docs/installation/play-cdn (development only).
Babel documentation: https://babeljs.io/docs/babel-standalone.html.
No new production service or cost authorized. This is a separate review gate, not a replacement for the existing five application suites.
