# Browser dependency review — initial inventory

Scope: observed external executable entry points in Field Guide, AuditPilot and customer workspace. No changes to customer-facing assets. Not a full network or licence compliance audit.

| Dependency | Current source | Status |
|---|---|---|
| React / React DOM | unpkg 18.3.1 | Pinned direct version; registry audit added |
| Babel standalone | unpkg 7.26.10 | Pinned; in-browser JSX compilation should move to build |
| Lucide | unpkg 0.468.0 | Pinned direct version; registry audit added |
| Tailwind | Locked 3.4.17 compiler | Local CSS in all generated pages. Never publish raw input files. |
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

## Compiled candidate (2026-12-09)
Existing application and browser advisory workflows passed for e4d7e99 (48370803444 and 48370804594). The exact audit report and licence metadata still require inspection. New isolated candidate builds original JSX using the same Babel standalone version at build time, compiles Tailwind 3.4.17 CSS, and copies same-version React/ReactDOM and Lucide browser assets plus runtime licence texts from npm packages. It preserves the original source and normal preview/deployment path. The candidate workflow resolves a lockfile, records SHA-256 evidence and tests all six modules, SVG/PNG downloads, representative styles/icons and absence of external requests. First-run CI and visual parity are pending; pin reviewed lockfile and validate asset provenance before release integration. Candidate is not production-ready or deployed. Tailwind 3.4.17 selected provisionally to match the existing v3 utility syntax; no claim of pixel parity. Existing Clerk and AuditPilot external resources are outside this change.

## Release integration evidence
Candidate CI 48471437356 passed six modules, SVG/PNG exports, style/icon assertions and network-blocked regression. Baseline CI 48471437223 and browser advisory CI 48471437236 also passed. Downloaded candidate artifact 16365289819; all ten asset SHA-256 values and dependency-lock SHA-256 matched evidence. Approved-evidence.json pins those exact files for development release assembly; this is integrity pinning, not third-party provenance or license clearance. `python3 scripts/build_preview.py --compiled-guide guide-candidate` assembles only the reviewed files. It rejects source/navigation drift, extra files, symlinks, modified manifests or altered assets before touching dist. Without the flag the old build is unchanged, to preserve existing staging installer behavior until new integration tests and staging visual acceptance pass. CI now also checks the assembled dist, tamper rejection and actual local Worker asset exclusion. Build artifact can be retrieved from the successful run; no new deployment authorized. Future candidate changes require review of new lock and hashes rather than blindly updating approval. The build still resolves a fresh lock in CI; hash drift blocks acceptance and must be investigated. License metadata details, pixel parity and runtime CSP remain open.

## Route-specific CSP increment
Release integration passed 48476515799; baseline and advisory workflows passed 48476515891 and 48476515747. Compiled-only build appends Content-Security-Policy-Report-Only on /field-guide-full.html and /field-guide-full, with no remote report endpoint. Existing enforced baseline remains. Candidate policy denies network connections, remote and inline scripts, eval, frames, forms and workers; permits same-origin scripts and styles, existing inline styling, and data/blob images for exports. Inline style exception is deliberate and remains a limitation. CI now enforces the same policy in a local browser harness to check all six modules and downloads without CSP violations and tests a harmless inline-script injection is blocked. Actual local Worker header tests check final routes and absence on unrelated pages. First new CI pending; remote report-only observation and enforcement decision remain open. No policy change on default legacy build or identity/OCR routes. No data collection endpoint, deployment, or new services.

## AuditPilot runtime increment
Field Guide CSP, baseline and advisory gates passed (48477513662, 48477513609, 48477513596). See commercial/AUDITPILOT_RUNTIME.md for synthetic Chromium network trace and isolated local PDF build. CI pending; OCR resource paths and license provenance still require inspection. No deployment or public source change.

AuditPilot runtime candidate passed (48482372950); actual sanitized trace reviewed, 11 baseline vs four OCR-only external resource combinations after local PDF. Offline OCR candidate and evidence checks added, pending CI. See AUDITPILOT_RUNTIME.md.

Offline media CI passed (48484102744); exact artifact and lock hashes checked. Controlled opt-in release assembly and preliminary attribution added; integration CI pending. See AUDITPILOT_RUNTIME.md.

## Static CSS maintenance

After installing the exact Guide lock, run `node commercial/guide-build/static-css.mjs --write` for changes to demo or readiness classes or palettes. Review the generated diff. Running without --write verifies reproducibility and the demo integrity attributes. The source palette files live beside the compiler. The checked-in preview-guide.css must match the reviewed compiled asset. A change to the original Guide requires a fresh evidence review. Serve only the allowlisted build. The Clerk runtime remains tenant-managed.

### Clerk script integrity

The [acceptance Worker](acceptance-worker.mjs) proposes a report-only policy for /customer and /customer.html after Access validation, with accounts enabled and the development key matching the issuer. It preserves the existing enforced policy. The initial sources follow [Clerk's guidance](https://clerk.com/docs/guides/secure/best-practices/csp-headers) for the exact Frontend API, bot challenge, fraud prevention, image and style requirements. Only the fraud prevention connection source allows nonstandard HTTPS ports.

Observe the [local browser event](https://developer.mozilla.org/en-US/docs/Web/API/Document/securitypolicyviolation_event) during the authorized private session. The report group has no reporting endpoint. Do not set one, export a network trace or copy console output. Record only the directive, first-party or provider origin and affected step, without paths, parameters, identity values or tokens. Compare sign-in, session refresh, authorized recovery and sign-out. Review unexpected origins before changing the allowlist. The policy does not enforce new restrictions in production.

The optional public settings `CLERK_UI_INTEGRITY` and `CLERK_JS_INTEGRITY` each take one sha384- digest encoded in standard Base64. Set both together only after reviewing the exact issuer responses and testing sign-in and recovery in isolation. Missing both preserves managed updates. Partial or malformed configuration blocks initialization. A provider update that changes either response will block sign-in until a reviewed pair is available. Test recovery with the previously approved script bytes and digest pair before activation. The two checks do not cover dynamically loaded resources. No tenant values are included here.

### D01 combined candidate request audit

The combined candidate compiles demo JSX with the reviewed Guide Babel lock and reuses its verified React and React DOM files with integrity attributes. The default source preview still relies on pinned external scripts. Readiness uses local Inter when installed and otherwise the existing sans-serif fallback.

Run `node candidate-network.test.cjs` against the combined dist. Chromium blocks external requests and fails on any observed during initial page load. The fixture disables identity. This covers page loads only. Authenticated sessions, user-initiated links, portal redirects, provider processing regions and vendor terms require separate review.

## Development issuer observation on December 18, 2026

The public staging issuer's two major-version script URLs each returned 307 to a version on the same issuer, then 200 JavaScript. Both responses in each chain allowed the staging origin via CORS. Compared decoded bytes with the exact package entries from npm after verifying each archive's SHA-512 integrity. No installation, script execution, token or account access was needed.

| Entry | Observed version | Bytes | SHA-384 for the observed response only |
|---|---|---:|---|
| @clerk/ui · dist/ui.browser.js | 1.48.0 | 147911 | `sha384-v+1neHP9qX0PG6EdhWtUAdMu2kXIrvBPksPwPborIODxLqF8vKl4Nvqd1epKv/4b` |
| @clerk/clerk-js · dist/clerk.browser.js | 6.50.6 | 333893 | `sha384-yaVr8K9B6QGjCTeLiGfHrSjvEJEzg24KfLdDUvJvlOWhrI8MnifNubpByhekRdPH` |

Both package manifests declare MIT and contain LICENSE files. These observations do not approve production pins. A major-version URL can change. Review a changed pair and its dynamically loaded resources before adoption. Keep the prior reviewed pair available for rollback.

The SDK contains a telemetry endpoint. The customer workspace now passes `telemetry: false` at load using [Clerk's JavaScript opt-out](https://clerk.com/legal/telemetry). A string in the SDK cannot establish traffic. Authentication, recovery and anti-abuse requests still require observation during authorized acceptance.

### Bundled browser advisory review

The exact 14 mapped OCR/PDF package versions and two managed Clerk versions were checked against npm's bulk advisory service. The response identified one moderate advisory for fflate 0.8.1, [GHSA-px8p-9vwx-vf98](https://github.com/advisories/GHSA-px8p-9vwx-vf98). A newly resolved lock alone misses the older code embedded in jsPDF.

The affected unzipSync function starts at line 2565 of the mapped fflate browser source. All 5,643 fflate mappings in jspdf.umd.min.js.map point to lines at or below 1598. The filters and PNG modules import zlibSync. AuditPilot writes a text PDF and does not import ZIP archives. No affected path was identified in the reviewed bundle. Preserve the pinned bytes and revisit this finding when the bundle or import path changes. This review does not cover every runtime dependency.
