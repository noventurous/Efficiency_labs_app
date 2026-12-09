-- Widen project labels without altering any stored assessment or entitlement.
CREATE TABLE assurance_snapshots_v2 (
 id TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 project_code TEXT NOT NULL CHECK(length(project_code) BETWEEN 1 AND 80),
 methodology TEXT NOT NULL CHECK(methodology='EL-TRACK-1'),
 controls_json TEXT NOT NULL CHECK(json_valid(controls_json) AND length(controls_json)<=2048),
 score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
 gaps INTEGER NOT NULL CHECK(gaps BETWEEN 0 AND 10),
 critical_gaps INTEGER NOT NULL CHECK(critical_gaps BETWEEN 0 AND 10),
 recommendation TEXT NOT NULL CHECK(recommendation IN ('HOLD','CONDITIONAL REVIEW','READY FOR EVIDENCE REVIEW')),
 created_at INTEGER NOT NULL CHECK(created_at>=0)
);
INSERT INTO assurance_snapshots_v2(rowid,id,account_id,project_code,methodology,controls_json,score,gaps,critical_gaps,recommendation,created_at) SELECT rowid,id,account_id,project_code,methodology,controls_json,score,gaps,critical_gaps,recommendation,created_at FROM assurance_snapshots;
DROP TABLE assurance_snapshots;
ALTER TABLE assurance_snapshots_v2 RENAME TO assurance_snapshots;
CREATE INDEX assurance_snapshots_account_idx ON assurance_snapshots(account_id,created_at DESC,id);
CREATE INDEX assurance_snapshots_project_idx ON assurance_snapshots(account_id,project_code,created_at DESC,id);
