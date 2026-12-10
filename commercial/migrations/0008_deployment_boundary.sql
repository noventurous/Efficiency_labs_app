-- Empty by default. Owner initializes this only on a newly provisioned production database.
CREATE TABLE deployment_boundary (
 id INTEGER PRIMARY KEY CHECK(id=1),
 mode TEXT NOT NULL CHECK(mode='production'),
 origin TEXT NOT NULL CHECK(origin LIKE 'https://%'),
 issuer TEXT NOT NULL CHECK(issuer LIKE 'https://%')
);
CREATE TRIGGER deployment_boundary_fresh
BEFORE INSERT ON deployment_boundary
WHEN EXISTS(SELECT 1 FROM accounts) OR EXISTS(SELECT 1 FROM identities)
 OR EXISTS(SELECT 1 FROM checkout_requests) OR EXISTS(SELECT 1 FROM entitlements)
 OR EXISTS(SELECT 1 FROM billing_customers) OR EXISTS(SELECT 1 FROM payment_events)
 OR EXISTS(SELECT 1 FROM products WHERE enabled=1)
 OR EXISTS(SELECT 1 FROM assurance_snapshots) OR EXISTS(SELECT 1 FROM assurance_actions)
 OR EXISTS(SELECT 1 FROM privacy_requests)
BEGIN SELECT RAISE(ABORT,'production_requires_fresh_database'); END;
CREATE TRIGGER deployment_boundary_no_update BEFORE UPDATE ON deployment_boundary
BEGIN SELECT RAISE(ABORT,'immutable_deployment_boundary'); END;
CREATE TRIGGER deployment_boundary_no_delete BEFORE DELETE ON deployment_boundary
BEGIN SELECT RAISE(ABORT,'immutable_deployment_boundary'); END;
