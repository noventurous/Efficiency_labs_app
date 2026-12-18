-- Isolated fixtures only. Never include this file in the shared migrations.
-- A missing guard, existing records or a production marker must leave access denied.
CREATE TABLE acceptance_fixture (
 worker TEXT PRIMARY KEY NOT NULL CHECK(worker='efficiency-labs-acceptance'),
 phase TEXT NOT NULL DEFAULT 'empty' CHECK(phase IN ('empty','active','shared','expired','revoked'))
);
CREATE TRIGGER acceptance_fixture_fresh BEFORE INSERT ON acceptance_fixture
WHEN NEW.phase<>'empty' OR NOT EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='retention_notice_boundary')
 OR EXISTS(SELECT 1 FROM deployment_boundary) OR EXISTS(SELECT 1 FROM products WHERE enabled=1)
 OR EXISTS(SELECT 1 FROM accounts) OR EXISTS(SELECT 1 FROM identities) OR EXISTS(SELECT 1 FROM memberships)
 OR EXISTS(SELECT 1 FROM billing_customers) OR EXISTS(SELECT 1 FROM checkout_requests)
 OR EXISTS(SELECT 1 FROM test_checkout_orders) OR EXISTS(SELECT 1 FROM test_payment_holds)
 OR EXISTS(SELECT 1 FROM entitlements) OR EXISTS(SELECT 1 FROM payment_events)
 OR EXISTS(SELECT 1 FROM assurance_snapshots) OR EXISTS(SELECT 1 FROM assurance_actions)
 OR EXISTS(SELECT 1 FROM privacy_requests) OR EXISTS(SELECT 1 FROM retention_activity)
 OR EXISTS(SELECT 1 FROM retention_review_evidence)
BEGIN SELECT RAISE(ABORT,'fresh_acceptance_database_required'); END;
-- Only a separately approved SQL update on this fixture table can advance the
-- session. No HTTP route changes phase. Each transition is a single statement.
CREATE TRIGGER acceptance_transition BEFORE UPDATE OF phase ON acceptance_fixture
BEGIN
 SELECT RAISE(ABORT,'unexpected_fixture_phase') WHERE NOT (
  (OLD.phase='empty' AND NEW.phase='active') OR (OLD.phase='active' AND NEW.phase='shared')
  OR (OLD.phase='shared' AND NEW.phase='expired')
  OR (OLD.phase IN ('active','shared','expired') AND NEW.phase='revoked'));
 SELECT RAISE(ABORT,'fixture_isolation_required') WHERE EXISTS(SELECT 1 FROM deployment_boundary)
  OR EXISTS(SELECT 1 FROM billing_customers) OR EXISTS(SELECT 1 FROM checkout_requests)
  OR EXISTS(SELECT 1 FROM test_checkout_orders) OR EXISTS(SELECT 1 FROM test_payment_holds)
  OR EXISTS(SELECT 1 FROM payment_events) OR EXISTS(SELECT 1 FROM retention_activity)
  OR EXISTS(SELECT 1 FROM retention_review_evidence);
END;

-- Provision the approved first owner alone. The unmatched fixture grant is
-- intentional and must appear in the operator's payment exception count.
CREATE TRIGGER acceptance_active AFTER UPDATE OF phase ON acceptance_fixture WHEN NEW.phase='active'
BEGIN
 SELECT RAISE(ABORT,'one_fixture_owner_required') WHERE (SELECT count(*) FROM accounts)<>1
  OR (SELECT count(*) FROM identities)<>1 OR (SELECT count(*) FROM memberships)<>1
  OR EXISTS(SELECT 1 FROM entitlements) OR EXISTS(SELECT 1 FROM products WHERE enabled=1);
 UPDATE products SET enabled=1 WHERE sku='assurance-professional' AND billing_mode='payment';
 INSERT INTO entitlements(account_id,sku,source_kind,source_id,state,valid_from,valid_until,updated_at)
 SELECT a.id,'assurance-professional','payment','acceptance-only','active',unixepoch()-1,unixepoch()+3600,unixepoch()
 FROM accounts a JOIN memberships m ON m.account_id=a.id JOIN identities i ON i.id=m.identity_id
 WHERE a.status='active' AND m.status='active' AND m.role='owner' AND i.issuer GLOB 'https://*.clerk.accounts.dev';
 SELECT RAISE(ABORT,'fixture_grant_failed') WHERE (SELECT count(*) FROM membership_entitlements)<>1;
END;

-- Provision the second owner independently and verify isolation before sharing.
CREATE TRIGGER acceptance_share AFTER UPDATE OF phase ON acceptance_fixture WHEN NEW.phase='shared'
BEGIN
 SELECT RAISE(ABORT,'two_fixture_owners_required') WHERE (SELECT count(*) FROM accounts)<>2
  OR (SELECT count(*) FROM identities)<>2 OR (SELECT count(*) FROM memberships)<>2
  OR (SELECT count(DISTINCT issuer) FROM identities)<>1 OR (SELECT count(*) FROM entitlements)<>1;
 INSERT INTO memberships(account_id,identity_id,role)
 SELECT v.account_id,m.identity_id,'member' FROM membership_entitlements v
 JOIN memberships m ON m.account_id<>v.account_id AND m.identity_id<>v.identity_id
 JOIN accounts a ON a.id=m.account_id
 WHERE m.role='owner' AND m.status='active' AND a.status='active' AND v.valid_until>unixepoch();
 SELECT RAISE(ABORT,'fixture_share_failed') WHERE (SELECT count(*) FROM membership_entitlements)<>2;
END;

CREATE TRIGGER acceptance_expire AFTER UPDATE OF phase ON acceptance_fixture WHEN NEW.phase='expired'
BEGIN
 SELECT RAISE(ABORT,'revoke_member_first') WHERE NOT EXISTS(
  SELECT 1 FROM memberships WHERE role='member' AND status='revoked');
 UPDATE entitlements SET valid_until=min(valid_until,unixepoch()),updated_at=unixepoch()
 WHERE source_kind='payment' AND source_id='acceptance-only' AND sku='assurance-professional' AND state='active';
 SELECT RAISE(ABORT,'fixture_expiry_failed') WHERE changes()<>1;
END;

CREATE TRIGGER acceptance_revoke AFTER UPDATE OF phase ON acceptance_fixture WHEN NEW.phase='revoked'
BEGIN
 UPDATE entitlements SET state='revoked',updated_at=unixepoch()
 WHERE source_kind='payment' AND source_id='acceptance-only' AND sku='assurance-professional' AND state='active';
 SELECT RAISE(ABORT,'fixture_revocation_failed') WHERE changes()<>1 OR EXISTS(SELECT 1 FROM membership_entitlements);
 -- Also close a temporary membership if the session is stopped before expiry.
 UPDATE memberships SET status='revoked' WHERE role='member' AND status='active'
  AND account_id=(SELECT account_id FROM entitlements WHERE source_kind='payment'
                  AND source_id='acceptance-only' AND sku='assurance-professional');
 UPDATE products SET enabled=0 WHERE sku='assurance-professional';
END;
INSERT INTO acceptance_fixture(worker) VALUES ('efficiency-labs-acceptance');
CREATE TRIGGER acceptance_no_production BEFORE INSERT ON deployment_boundary
BEGIN SELECT RAISE(ABORT,'fixture_database_only'); END;
