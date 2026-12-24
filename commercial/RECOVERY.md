# Recovery and incident-response runbook — draft

Scope covers a separately authorized recovery drill for the existing refunded staging database or the paused production database. The staging Worker serves a public domain. No provider export, customer-data handling, live restore or payment is authorized by this document. Use the [owner queue](LAUNCH.md#owner-action-queue). Keep backups, credentials, records and hashes out of chat, source control and logs.

## Proposed read-only inventory

D05 and E05, December 18. The earlier production metadata authorization is spent. The following are distinct, optional approvals under the GET-only safeguard. For each approved target, resolve a single exact database through GET `/accounts/{account_id}/d1/database`. If ambiguous, outside the free allowance or unexpected, stop. Use POST `/accounts/{account_id}/d1/database/{database_id}/query` once for that database with JSON field `sql` containing exactly its one SELECT below. No retries, export, full records, credentials, identifiers, schema changes, customer writes or retention processing. Confirm zero writes and no database change. Report only sanitized indicators, migration match, approved schema names and query costs. No reversal is needed for reads. Stop and escalate any unexpected change. If deferred, these remain unverified until an authorized inspection or protected recovery drill covers them.

### Production presence

Only efficiency-labs-production. This checks for any existing records before considering a fresh-database cutover. Each output is a presence bit. Unexpected records require reconciliation and preservation. No migration or marker query is repeated.

```sql
SELECT
 EXISTS(SELECT 1 FROM accounts) AS accounts_present,
 EXISTS(SELECT 1 FROM identities) AS identities_present,
 EXISTS(SELECT 1 FROM memberships) AS memberships_present,
 EXISTS(SELECT 1 FROM billing_customers) AS billing_present,
 EXISTS(SELECT 1 FROM checkout_requests) AS requests_present,
 EXISTS(SELECT 1 FROM test_checkout_orders) AS orders_present,
 EXISTS(SELECT 1 FROM payment_events) AS events_present,
 EXISTS(SELECT 1 FROM test_payment_holds) AS holds_present,
 EXISTS(SELECT 1 FROM entitlements) AS grants_present,
 EXISTS(SELECT 1 FROM assurance_snapshots) AS reviews_present,
 EXISTS(SELECT 1 FROM assurance_actions) AS tasks_present,
 EXISTS(SELECT 1 FROM privacy_requests) AS privacy_requests_present
```

### Staging and refund preservation

Only efficiency-labs-staging. Inspect migration names, schema object names, catalogue counts, active grant presence and whether at least one matching refunded order has a revoked grant. No assumption that staging reached migration 0008. This cannot establish denial through a live session, identify an individual account or clear a production migration. Both queries returned one row without writes on query-only SQLite fixtures at 0008 and 0007 respectively.

```sql
SELECT
 (SELECT group_concat(name, ',') FROM (SELECT name FROM d1_migrations ORDER BY id)) AS migrations,
 (SELECT group_concat(type||':'||name, ',') FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%') AS objects,
 (SELECT count(*) FROM products) AS products,
 (SELECT count(*) FROM products WHERE enabled=1) AS enabled,
 EXISTS(SELECT 1 FROM products WHERE sku='assurance-professional' AND enabled=1 AND billing_mode='payment') AS professional_on,
 EXISTS(SELECT 1 FROM accounts) AS accounts_present,
 EXISTS(SELECT 1 FROM payment_events) AS events_present,
 EXISTS(SELECT 1 FROM entitlements WHERE state='active') AS active_grants,
 EXISTS(SELECT 1 FROM test_payment_holds h
  JOIN test_checkout_orders o ON o.id=h.order_id AND o.payment_intent_id=h.payment_intent_id
  JOIN entitlements e ON e.account_id=o.account_id AND e.sku=o.sku
   AND e.source_kind='payment' AND e.source_id=o.payment_intent_id
  WHERE h.reason='refund' AND o.fulfilled_at IS NOT NULL AND e.state='revoked') AS refund_revoked
```

## Prepared production drill for approval (2026-12-21)

The owner authorized the two read-only inventory checks and preparation of a protected backup and isolated local drill for the paused `efficiency-labs-production` database, with no remote restore, production migration, additional expense or customer-data change. **No data has been exported.** The inventory checks are prepared but blocked: the local Wrangler OAuth access token expired at 20:14 UTC and returned HTTP 9109, so no provider read can run until the owner re-authenticates privately.

| Item | Proposed arrangement | Owner decision |
|---|---|---|
| Source and recovery point | Only `efficiency-labs-production`, resolved by one GET. **Approved:** export at drill commencement after confirming no writes. RTO and RPO are 24 hours, subject to payment reconciliation. | Approved 2026-12-21. |
| Target | Isolated local D1 with the dummy-ID configuration below. No Worker is started, no remote import, no binding, and the acceptance database is never used. | Approved. |
| Verification | `python3 -I scripts/verify_recovery.py --paused-production` on the roundtrip export. It requires the production origin/issuer marker, five disabled products, no acceptance marker and the expected tables. **Approved:** zero differences between the exported snapshot and the restored copy. | Approved. |
| Rollback / unbound state | No production Worker is bound to the production database; the unbound state is preserved. Re-verify GET settings and version before export. The drill changes no service state, so no rollback is expected. | Approved: preserve the unbound state. |
| Timing | Measure import-to-verification time. The synthetic local baseline was 9.5 seconds. | RTO/RPO 24 hours approved. |
| Encrypted storage | **Established and synthetic-tested.** Persistent ciphertext lives in a 0700 directory outside the repository (`private-recovery-drill-20261221`); only GPG AES-256 symmetric ciphertext is written there. Plaintext is confined to the RAM-backed `/tmp/opencode` tmpfs inside a user cgroup scope with `MemorySwapMax=0` and `MemoryMax=2G`, verified as `memory.swap.max=0`, so temporary files cannot reach swap. Local D1 state and roundtrip files must stay in that scope. The owner supplies the GPG passphrase out-of-band; it is never stored beside the ciphertext. Residual limit: the scope depends on the local systemd user session, and the root disk remains unencrypted for anything written outside the scope. | Mechanism accepted for use; passphrase still needed. |
| Disposal | Keep the encrypted blob and a privately recorded SHA-256 until the owner decides. Then delete the blob and passphrase (crypto-shredding), remove the scoped D1 state and roundtrip export, and discard the tmpfs work directory. SSD wear levelling means physical erasure is not guaranteed. | Pending owner confirmation. |

Synthetic validation on 2026-12-21: inside the no-swap scope, a synthetic SQL file was GPG-encrypted to the private directory, the plaintext was removed, the ciphertext contained no plaintext marker, the decrypt roundtrip was identical, and the test ciphertext was deleted. No customer data was used.

The two authorized inventory reads completed on 2026-12-21 with no writes: `efficiency-labs-production` returned zero in all twelve presence checks; `efficiency-labs-staging` returned eight migrations through `0008_deployment_boundary.sql`, 25 schema objects, five products with one enabled, one account, one payment event, zero active grants and a matched revoked refund. The export and local drill await the owner's GPG passphrase and use the approved drill-commencement recovery point.

**Owner-confirmed drill result (2026-12-21).** The owner reports the drill completed successfully with zero differences. The encrypted snapshot `efficiency-labs-production-20261222T012417Z.sql.gpg` (mode 600) and its private digest file are preserved in the protected directory; a local recomputation matched the stored ciphertext digest. No plaintext was retained. Decryptability is exercised only by the owner with `bash scripts/production_recovery_drill.sh --decrypt-check`, which prompts hidden, decrypts through a pipe into an in-memory SQLite integrity check, prints only a status and table count and discards the plaintext; the empty and wrong-passphrase paths were tested and fail closed.

After approval and credential renewal, the sequence is: one GET to resolve the exact database; the two authorized read-only inventory SELECTs (production presence and staging/refund preservation, exactly as written above); export to the encrypted directory; import and export locally with the dummy-ID `wrangler.json`; run `verify_recovery.py --paused-production`; record elapsed time and a pass/fail stage only; then dispose under the approved plan.

## Local application rehearsal

Run `python3 -I scripts/test_d1_recovery.py` from the reviewed branch with Node 22, local Wrangler 4.171.0 at the repository root and the locked commercial dependency installed. The [existing exercise](../scripts/test_d1_recovery.py) generates two temporary local D1 databases and a fictional boundary on reserved test domains. It takes no user input. It applies the migrations to the empty source once. The [application exercise](recovery-exercise.mjs) uses [local Wrangler bindings](https://developers.cloudflare.com/workers/wrangler/api/) with remote bindings disabled, disposable signing keys, simulated limits and no payment credentials. It imports the source dump once into the empty second database and checks the restored result.

Record the measured time from import to final verification and [access outcomes](ACCEPTANCE.md#december-19--restored-workspace-and-payment-integrity). This interval excludes initial provisioning, source export, incident response, offline transport, reconciliation and return to service. Keep it separate from the owner's recovery time and acceptable data-loss decisions. Never target an actual backup with the application rehearsal. Use only the protected, offline procedure below for approved provider data.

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
