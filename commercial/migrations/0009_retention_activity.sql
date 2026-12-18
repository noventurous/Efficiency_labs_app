-- Additive only: no deletion, no fabricated history, no customer notifications.
CREATE TABLE retention_activity (
 account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
 last_activity_at INTEGER NOT NULL CHECK(last_activity_at >= 0)
);
-- Account rows without observed activity require manual review, not automatic eligibility.
CREATE VIEW retention_review_facts AS
 SELECT a.id AS account_id,a.status,a.created_at,r.last_activity_at,
 (SELECT MAX(e.valid_until) FROM entitlements e WHERE e.account_id=a.id AND e.state='active' AND e.sku='assurance-professional') AS paid_until,
 EXISTS(SELECT 1 FROM entitlements e WHERE e.account_id=a.id AND (e.state='pending' OR (e.state='active' AND (e.valid_until IS NULL OR e.sku<>'assurance-professional')))) AS other_or_pending_access,
 EXISTS(SELECT 1 FROM entitlements e WHERE e.account_id=a.id AND e.state='revoked') AS revoked_access,
 EXISTS(SELECT 1 FROM test_payment_holds h JOIN test_checkout_orders o ON o.id=h.order_id WHERE o.account_id=a.id) AS payment_hold,
 EXISTS(SELECT 1 FROM checkout_requests c WHERE c.account_id=a.id) AS checkout_history,
 EXISTS(SELECT 1 FROM billing_customers b WHERE b.account_id=a.id) AS billing_history,
 EXISTS(SELECT 1 FROM privacy_requests p WHERE p.account_id=a.id AND p.state='requested') AS deletion_requested,
 EXISTS(SELECT 1 FROM entitlements e WHERE e.account_id=a.id) AS entitlement_history
 FROM accounts a LEFT JOIN retention_activity r ON r.account_id=a.id;
