-- 0001: minimal commercial foundation. No secrets or receipt/assessment contents.
-- Account identifiers and identity subjects are assigned by trusted server code.
CREATE TABLE accounts (
 id TEXT PRIMARY KEY NOT NULL,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','closed')),
 created_at INTEGER NOT NULL CHECK(created_at >= 0)
);
CREATE TABLE identities (
 id TEXT PRIMARY KEY NOT NULL,
 issuer TEXT NOT NULL,
 subject TEXT NOT NULL,
 created_at INTEGER NOT NULL CHECK(created_at >= 0),
 UNIQUE(issuer, subject)
);
CREATE TABLE memberships (
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 identity_id TEXT NOT NULL REFERENCES identities(id) ON DELETE CASCADE,
 role TEXT NOT NULL CHECK(role IN ('owner','member')),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','revoked')),
 PRIMARY KEY(account_id,identity_id)
);
CREATE INDEX memberships_identity_idx ON memberships(identity_id);
CREATE TABLE products (
 sku TEXT PRIMARY KEY NOT NULL,
 billing_mode TEXT NOT NULL CHECK(billing_mode IN ('payment','subscription')),
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1))
);
-- Catalog is disabled until owner-approved scope, pricing and fulfillment are validated.
INSERT INTO products(sku,billing_mode) VALUES
 ('assurance-practitioner','payment'),('assurance-professional','payment'),
 ('assurance-transformation','payment'),('auditpilot-pro','subscription'),
 ('auditpilot-firm','subscription');
CREATE TABLE billing_customers (
 account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
 stripe_customer_id TEXT NOT NULL UNIQUE
);
CREATE TABLE checkout_requests (
 id TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
 sku TEXT NOT NULL REFERENCES products(sku),
 stripe_session_id TEXT UNIQUE,
 created_at INTEGER NOT NULL CHECK(created_at >= 0),
 UNIQUE(id,account_id,sku)
);
CREATE TABLE entitlements (
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
 sku TEXT NOT NULL REFERENCES products(sku),
 source_kind TEXT NOT NULL CHECK(source_kind IN ('payment','subscription')),
 source_id TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('active','revoked','pending')),
 valid_from INTEGER NOT NULL CHECK(valid_from >= 0),
 valid_until INTEGER CHECK(valid_until IS NULL OR valid_until > valid_from),
 updated_at INTEGER NOT NULL CHECK(updated_at >= 0),
 PRIMARY KEY(source_kind,source_id,sku),
 CHECK(source_kind <> 'subscription' OR valid_until IS NOT NULL)
);
CREATE INDEX entitlements_account_sku_idx ON entitlements(account_id,sku,state,valid_until);
-- Store only minimal event metadata, not webhook payload or payment-card data.
CREATE TABLE payment_events (
 event_id TEXT PRIMARY KEY NOT NULL,
 event_type TEXT NOT NULL,
 stripe_created_at INTEGER NOT NULL CHECK(stripe_created_at >= 0),
 processed_at INTEGER NOT NULL CHECK(processed_at >= 0),
 outcome TEXT NOT NULL CHECK(outcome IN ('applied','ignored'))
);
-- This view is not an authorization boundary; callers must bind trusted account/identity
-- and check expiry using a trusted server clock on each request.
CREATE VIEW membership_entitlements AS
 SELECT m.identity_id,e.account_id,e.sku,e.valid_from,e.valid_until
 FROM entitlements e
 JOIN accounts a ON a.id=e.account_id
 JOIN memberships m ON m.account_id=e.account_id
 JOIN products p ON p.sku=e.sku
 WHERE a.status='active' AND m.status='active' AND p.enabled=1 AND e.state='active';
