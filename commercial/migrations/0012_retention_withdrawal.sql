-- Withdrawing verification must not make the previous delivery reusable.
CREATE TRIGGER retention_notice_withdrawn
AFTER UPDATE OF notice_status ON retention_review_evidence
WHEN OLD.notice_status='verified' AND NEW.notice_status='none'
BEGIN
 UPDATE retention_review_evidence
 SET invalid_through=max(coalesce(OLD.invalid_through,0),coalesce(NEW.invalid_through,0),OLD.notice_at,unixepoch())
 WHERE account_id=NEW.account_id;
END;

-- Reject stale evidence writes that would erase a hold or withdrawal boundary.
CREATE TRIGGER retention_notice_boundary
BEFORE UPDATE OF invalid_through ON retention_review_evidence
WHEN OLD.invalid_through IS NOT NULL AND
 (NEW.invalid_through IS NULL OR NEW.invalid_through<OLD.invalid_through)
BEGIN
 SELECT RAISE(ABORT,'retention_boundary_regression');
END;
