-- Existing review facts remain intact. A notice needs a verified active owner.
ALTER TABLE retention_review_evidence ADD COLUMN verified_owner_id TEXT;
ALTER TABLE retention_review_evidence ADD COLUMN invalid_through INTEGER
 CHECK(invalid_through IS NULL OR invalid_through >= 0);

-- Preserve prior delivery facts. A hold release must not resurrect a stale notice.
CREATE TRIGGER retention_clearance_changed
AFTER UPDATE OF legal_hold,dispute_clear,privacy_clear,identity_verified,verified_owner_id,notice_status
ON retention_review_evidence
WHEN OLD.legal_hold <> NEW.legal_hold OR OLD.dispute_clear <> NEW.dispute_clear
  OR OLD.privacy_clear <> NEW.privacy_clear OR OLD.identity_verified <> NEW.identity_verified
  OR OLD.verified_owner_id IS NOT NEW.verified_owner_id
  OR (OLD.notice_status <> NEW.notice_status AND
      (OLD.notice_status='undeliverable' OR NEW.notice_status='undeliverable'))
BEGIN
 UPDATE retention_review_evidence SET invalid_through=max(coalesce(OLD.invalid_through,0),unixepoch())
 WHERE account_id=NEW.account_id;
END;

CREATE TRIGGER retention_owner_changed
AFTER UPDATE OF role,status,identity_id,account_id ON memberships
WHEN OLD.role='owner' AND (NEW.role<>OLD.role OR NEW.status<>OLD.status
 OR NEW.identity_id<>OLD.identity_id OR NEW.account_id<>OLD.account_id)
BEGIN
 UPDATE retention_review_evidence SET identity_verified=0,verified_owner_id=NULL
 WHERE account_id=OLD.account_id AND verified_owner_id=OLD.identity_id;
END;

CREATE TRIGGER retention_owner_removed AFTER DELETE ON memberships
WHEN OLD.role='owner'
BEGIN
 UPDATE retention_review_evidence SET identity_verified=0,verified_owner_id=NULL
 WHERE account_id=OLD.account_id AND verified_owner_id=OLD.identity_id;
END;

CREATE TRIGGER retention_identity_changed AFTER UPDATE OF issuer,subject ON identities
WHEN NEW.issuer<>OLD.issuer OR NEW.subject<>OLD.subject
BEGIN
 UPDATE retention_review_evidence SET identity_verified=0,verified_owner_id=NULL
 WHERE verified_owner_id=OLD.id;
END;

CREATE TRIGGER retention_privacy_opened AFTER INSERT ON privacy_requests
WHEN NEW.state='requested'
BEGIN
 UPDATE retention_review_evidence SET privacy_clear=0 WHERE account_id=NEW.account_id;
END;

CREATE TRIGGER retention_privacy_changed AFTER UPDATE OF state ON privacy_requests
WHEN OLD.state<>NEW.state
BEGIN
 UPDATE retention_review_evidence SET privacy_clear=0 WHERE account_id=NEW.account_id;
END;

CREATE TRIGGER retention_suspension AFTER UPDATE OF status ON accounts
WHEN OLD.status<>NEW.status
BEGIN
 UPDATE retention_review_evidence SET identity_verified=0,verified_owner_id=NULL WHERE account_id=NEW.id;
END;

CREATE VIEW retention_review_v3 AS
 SELECT f.*,v.invalid_through,
 EXISTS(SELECT 1 FROM memberships m WHERE m.account_id=f.account_id
   AND m.identity_id=v.verified_owner_id AND m.role='owner' AND m.status='active') AS verified_owner_active
 FROM retention_review_v2 f LEFT JOIN retention_review_evidence v USING(account_id);
