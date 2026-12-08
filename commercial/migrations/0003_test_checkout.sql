-- 0003: immutable, test-only one-time checkout order mapping.
-- No payment card data, Stripe secrets, or customer email stored.
CREATE TABLE test_checkout_orders (
 id TEXT PRIMARY KEY NOT NULL REFERENCES checkout_requests(id) ON DELETE RESTRICT,
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
 sku TEXT NOT NULL CHECK(sku='assurance-professional'),
 price_id TEXT NOT NULL,
 amount INTEGER NOT NULL CHECK(amount=14900),
 currency TEXT NOT NULL CHECK(currency='cad'),
 created_at INTEGER NOT NULL CHECK(created_at>=0),
 stripe_customer_id TEXT,
 stripe_session_id TEXT UNIQUE,
 payment_intent_id TEXT UNIQUE,
 fulfilled_at INTEGER,
 UNIQUE(account_id,sku),
 FOREIGN KEY(id,account_id,sku) REFERENCES checkout_requests(id,account_id,sku)
);
