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

CREATE TRIGGER test_checkout_binding_immutable
BEFORE UPDATE ON test_checkout_orders
WHEN (OLD.stripe_customer_id IS NOT NULL AND NEW.stripe_customer_id IS NOT OLD.stripe_customer_id)
 OR (OLD.stripe_session_id IS NOT NULL AND NEW.stripe_session_id IS NOT OLD.stripe_session_id)
 OR (OLD.payment_intent_id IS NOT NULL AND NEW.payment_intent_id IS NOT OLD.payment_intent_id)
 OR NEW.account_id IS NOT OLD.account_id OR NEW.price_id IS NOT OLD.price_id
 OR NEW.sku IS NOT OLD.sku OR NEW.amount IS NOT OLD.amount OR NEW.currency IS NOT OLD.currency
BEGIN
 SELECT RAISE(ABORT,'immutable_order_binding');
END;
