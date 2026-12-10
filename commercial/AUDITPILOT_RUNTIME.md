# AuditPilot runtime dependency review — development

Current: Tesseract.js 5.1.1 ESM entry from jsDelivr; worker, WASM and English language data resolve using library defaults. jsPDF 4.2.1 ESM entry from jsDelivr; CDN-generated transitive imports remain possible. Receipt recognition runs in browser; actual network path verification is needed before stronger privacy assertions. No real receipts used in this exercise.

New separate CI workflow:
- Chromium NetLog captures baseline PDF and OCR network requests including worker requests where Chromium records them. Summarizer removes query strings, fragments, credentials and headers; only external origin, path and method retained. Raw logs stay in temporary runner storage and are removed on success/failure. No customer files, telemetry service or remote report collector.
- Requires evidence of OCR and baseline PDF library resources; flags non-read external methods. GET-only observations do not prove absence of information disclosure or complete network coverage.
- Isolated PDF candidate uses exact jsPDF 4.2.1 npm UMD distribution, local ES module adapter, license text, and SHA-256 asset/lock evidence. Uses existing synthetic PDF export and OCR receipt regression, blocks external requests during PDF phase, and checks for absence of jsPDF CDN requests in full candidate trace. PDF save only; other jsPDF APIs/optional modules not tested.
- Candidate modifies only generated dist on CI, not public source/config or default release builder. No deploy command. First results pending.
- Next: inspect sanitized actual worker/core/model paths, confirm license and model provenance, pin reviewed dependencies and model assets, test OCR offline with real synthetic receipt and appropriate worker/WASM CSP. Do not integrate candidate until evidence reviewed; maintain manual-entry fallback. Account Clerk runtime and broader site security separate.

No new recurring cost, data migration, actual receipt transfer or production change authorized.
