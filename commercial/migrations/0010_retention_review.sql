-- Restricted operator evidence only. No backfill, delivery or erasure.
CREATE TABLE retention_review_evidence (
 account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
 never_used INTEGER NOT NULL DEFAULT 0 CHECK(never_used IN (0,1)),
 identity_verified INTEGER NOT NULL DEFAULT 0 CHECK(identity_verified IN (0,1)),
 legal_hold INTEGER NOT NULL DEFAULT 1 CHECK(legal_hold IN (0,1)),
 dispute_clear INTEGER NOT NULL DEFAULT 0 CHECK(dispute_clear IN (0,1)),
 privacy_clear INTEGER NOT NULL DEFAULT 0 CHECK(privacy_clear IN (0,1)),
 notice_status TEXT NOT NULL DEFAULT 'none' CHECK(notice_status IN ('none','verified','undeliverable')),
 notice_at INTEGER CHECK(notice_at >= 0),
 CHECK((notice_status='verified') = (notice_at IS NOT NULL))
);

CREATE VIEW retention_review_v2 AS
 SELECT f.*, v.never_used,v.identity_verified,v.legal_hold,v.dispute_clear,v.privacy_clear,
 v.notice_status,v.notice_at,
 (SELECT max(h.created_at,e.updated_at) FROM test_checkout_orders o
  JOIN test_payment_holds h ON h.order_id=o.id AND h.payment_intent_id=o.payment_intent_id
  JOIN entitlements e ON e.account_id=o.account_id AND e.sku=o.sku
    AND e.source_kind='payment' AND e.source_id=o.payment_intent_id
  WHERE o.account_id=f.account_id AND o.sku='assurance-professional'
    AND h.reason='refund' AND e.state='revoked'
    AND (SELECT count(*) FROM entitlements WHERE account_id=f.account_id)=1
    AND (SELECT count(*) FROM checkout_requests WHERE account_id=f.account_id)=1
 ) AS refunded_at
 FROM retention_review_facts f LEFT JOIN retention_review_evidence v USING(account_id);
