-- 0004: monotonic payment risk holds. Never auto-restore access after a dispute.
CREATE TABLE test_payment_holds (
 order_id TEXT PRIMARY KEY NOT NULL REFERENCES test_checkout_orders(id) ON DELETE RESTRICT,
 payment_intent_id TEXT UNIQUE NOT NULL,
 reason TEXT NOT NULL CHECK(reason IN ('refund','dispute')),
 created_at INTEGER NOT NULL CHECK(created_at>=0)
);
