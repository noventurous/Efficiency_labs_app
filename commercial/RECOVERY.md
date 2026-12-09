# Recovery and incident-response runbook — draft

Scope: Assurance Professional staging; no production restoration or live payment authorized. All actions require authorized operator access. Never paste customer exports, credentials, or tokens into chat or GitHub.

## Recovery exercise (no remote writes)

1. Identify exact Worker version, Git commit, D1 database and environment; stop if any identity is ambiguous. Record UTC time. Keep current deployment available.
2. Use the existing authenticated Wrangler session. Export staging D1 read-only to an access-restricted, encrypted local directory outside the repository. Use `wrangler d1 export <verified-staging-db> --remote --output=<private-path>/backup.sql`. Verify nonempty output and SHA-256 locally. No remote import, Time Travel restore or database deletion.
3. Import that export into a fresh isolated LOCAL D1 database using a separate local configuration and unique persistence directory. Verify config has no remote binding, then use `wrangler d1 execute <local-binding> --local --persist-to=<isolated-dir> --config=<local-config> --file=<private-path>/backup.sql`. Do not start any Worker with live provider keys against restored data.
4. Compare application schema, per-table counts and deterministic row hashes from the export/restored database. Check foreign keys/integrity where supported. Verify order/payment holds, entitlements, snapshots and actions; refunded entitlement must remain revoked. Record only aggregate pass/fail and timings. If export is inconsistent or restore fails, stop and retain original database untouched.
5. Restrict and remove exercise copies according to approved retention policy; until approved, keep only as long as required for authorized validation. Do not commit exports. Record recovery point and elapsed time; owner must approve RPO/RTO before launch.

## Incident response

- Suspected exposure, payment mismatch or cross-account access: disable checkout and affected access through approved configuration; preserve evidence and records. Do not erase or reset entitlements.
- Capture UTC timestamps, release/version, sanitized error codes and affected scope. Never log credentials, full requests, raw receipts or customer data in tickets.
- Investigate with least-privilege access; rotate compromised credentials via provider if warranted. Escalate privacy incidents for applicable notification review.
- For software rollback, identify last verified compatible Worker version, compare migration compatibility and check current database state. Restore code only if compatible. Never assume code rollback reverses migrations.
- For actual data recovery, owner must authorize separate plan: isolate writes, preserve current backup, restore to a separate target, reconcile Stripe events newer than backup and reapply holds/revocations before access returns. Verify customer isolation and no stale entitlements. Do not use destructive in-place Time Travel for testing.
- Resume service only after validation and explicit owner approval. Document root cause, corrective actions and support communication.

## Evidence and limitations

Existing synthetic SQLite restore passed in CI; actual remote-export-to-local drill, timings, backup schedule, retention policy and incident exercise remain unverified. No live resources are modified by this document.

Cloudflare documentation: https://developers.cloudflare.com/d1/best-practices/import-export-data/ and https://developers.cloudflare.com/d1/reference/time-travel/.
