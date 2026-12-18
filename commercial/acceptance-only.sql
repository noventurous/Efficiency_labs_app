-- Isolated fixtures only. Never include this file in the shared migrations.
-- A missing guard, existing records or a production marker must leave access denied.
CREATE TABLE acceptance_fixture (
 worker TEXT PRIMARY KEY NOT NULL CHECK(worker='efficiency-labs-acceptance')
);
CREATE TRIGGER acceptance_fixture_fresh BEFORE INSERT ON acceptance_fixture
WHEN NOT EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='retention_notice_boundary')
 OR EXISTS(SELECT 1 FROM deployment_boundary) OR EXISTS(SELECT 1 FROM products WHERE enabled=1)
 OR EXISTS(SELECT 1 FROM accounts) OR EXISTS(SELECT 1 FROM identities) OR EXISTS(SELECT 1 FROM memberships)
 OR EXISTS(SELECT 1 FROM billing_customers) OR EXISTS(SELECT 1 FROM checkout_requests)
 OR EXISTS(SELECT 1 FROM test_checkout_orders) OR EXISTS(SELECT 1 FROM test_payment_holds)
 OR EXISTS(SELECT 1 FROM entitlements) OR EXISTS(SELECT 1 FROM payment_events)
 OR EXISTS(SELECT 1 FROM assurance_snapshots) OR EXISTS(SELECT 1 FROM assurance_actions)
 OR EXISTS(SELECT 1 FROM privacy_requests) OR EXISTS(SELECT 1 FROM retention_activity)
 OR EXISTS(SELECT 1 FROM retention_review_evidence)
BEGIN SELECT RAISE(ABORT,'fresh_acceptance_database_required'); END;
INSERT INTO acceptance_fixture(worker) VALUES ('efficiency-labs-acceptance');
CREATE TRIGGER acceptance_no_production BEFORE INSERT ON deployment_boundary
BEGIN SELECT RAISE(ABORT,'fixture_database_only'); END;
