-- 0005: account privacy requests; no free text or customer documents.
CREATE TABLE privacy_requests (
 id TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
 kind TEXT NOT NULL CHECK(kind='deletion'),
 state TEXT NOT NULL DEFAULT 'requested' CHECK(state IN ('requested','completed','declined')),
 created_at INTEGER NOT NULL CHECK(created_at>=0),
 UNIQUE(account_id,kind)
);
