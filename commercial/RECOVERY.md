# Recovery and incident-response runbook — draft

Scope covers a separately authorized recovery drill for the existing refunded staging database or the paused production database. The staging Worker serves a public domain. No provider export, customer-data handling, live restore or payment is authorized by this document. Use the [owner queue](LAUNCH.md#owner-action-queue). Keep backups, credentials, records and hashes out of chat, source control and logs.

## Recovery exercise (no remote writes)

1. Obtain approval for the exact database, recovery point, time target, protected handling and disposal plan. Identify the Worker version or unbound state and the Git commit. Stop on ambiguity. Record the start in UTC. Keep the running service unchanged.
2. Only after authorization, use the approved account to export the named database to `backup.sql` in a fresh owner-only encrypted directory outside the repository. Preserve the original and verify its digest privately. Never import to a remote database or bind a recovered copy to a Worker. Do not use the acceptance database for this exercise.
3. Use an isolated offline machine with the reviewed tools already installed. In that private directory (mode 0700), use the following `wrangler.json` with a dummy ID. Start with no credentials or existing .wrangler state. Keep any private tool diagnostics in the same protected area. Never start a Worker. Run both local commands below from this directory with the same configuration. Wrangler 4.171.0 rejects `--persist-to` on export, so both commands must use the same default local state directory.

```json
{
  "name": "el-local-upgrade",
  "compatibility_date": "2026-12-06",
  "d1_databases": [
    {
      "binding": "LOCAL_DB",
      "database_name": "el-local-upgrade",
      "database_id": "00000000-0000-4000-8000-000000000003",
      "migrations_dir": "migrations"
    }
  ]
}
```

```sh
wrangler d1 execute LOCAL_DB --local --file backup.sql --config wrangler.json
wrangler d1 export LOCAL_DB --local --output roundtrip.sql --config wrangler.json
```

4. Run `python3 -I /path/to/reviewed/scripts/verify_recovery.py --refunded-staging` in the same directory. For the dedicated production database before activation, use `--paused-production` instead. The [offline comparison](../scripts/verify_recovery.py) loads two distinct trusted D1 dumps in memory. It checks integrity, foreign keys, schema, counts, row hashes and held payment grants. Staging must contain the matched revoked refund with no other active paid grant on a refunded workspace. Paused production must have the expected origin and issuer marker and five disabled products. A fixture marker blocks both. The tool has no provider connection and returns only a result stage or elapsed comparison time.
5. On failure preserve the original, keep access closed and escalate privately. Never weaken a check to accept an unfamiliar dump. A pass covers equality of the two inputs. Verify the source identity and freshness independently, reconcile external events and confirm actual access denial through an authorized observation. Record the recovery point and full elapsed restore time separately from the comparison time. Follow the approved handling plan. Disposal or live restoration requires separate authority.

## Incident response

- Suspected exposure, payment mismatch or cross-account access: disable checkout and affected access through approved configuration; preserve evidence and records. Do not erase or reset entitlements.
- Capture UTC timestamps, release/version, sanitized error codes and affected scope. Never log credentials, full requests, raw receipts or customer data in tickets.
- Investigate with least-privilege access; rotate compromised credentials via provider if warranted. Escalate privacy incidents for applicable notification review.
- For software rollback, identify last verified compatible Worker version, compare migration compatibility and check current database state. Restore code only if compatible. Never assume code rollback reverses migrations.
- For actual data recovery, owner must authorize separate plan: isolate writes, preserve current backup, restore to a separate target, reconcile Stripe events newer than backup and reapply holds/revocations before access returns. Verify customer isolation and no stale entitlements. Do not use destructive in-place Time Travel for testing.
- Resume service only after validation and explicit owner approval. Document root cause, corrective actions and support communication.

## Evidence and limitations

The [synthetic comparison](ACCEPTANCE.md#offline-recovery-comparison) covers the local workflow. The real protected drill, recovery targets, backup schedule, handling of copies and incident exercise remain open.

Cloudflare documentation: https://developers.cloudflare.com/d1/best-practices/import-export-data/ and https://developers.cloudflare.com/d1/reference/time-travel/.
