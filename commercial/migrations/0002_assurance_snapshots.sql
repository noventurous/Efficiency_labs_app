-- 0002: structured, append-only assurance snapshots. No evidence documents or narrative.
CREATE TABLE assurance_snapshots (
 id TEXT PRIMARY KEY NOT NULL,
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 project_code TEXT NOT NULL CHECK(length(project_code) BETWEEN 1 AND 24),
 methodology TEXT NOT NULL CHECK(methodology='EL-TRACK-1'),
 controls_json TEXT NOT NULL CHECK(json_valid(controls_json) AND length(controls_json)<=2048),
 score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
 gaps INTEGER NOT NULL CHECK(gaps BETWEEN 0 AND 10),
 critical_gaps INTEGER NOT NULL CHECK(critical_gaps BETWEEN 0 AND 10),
 recommendation TEXT NOT NULL CHECK(recommendation IN ('HOLD','CONDITIONAL REVIEW','READY FOR EVIDENCE REVIEW')),
 created_at INTEGER NOT NULL CHECK(created_at>=0)
);
CREATE INDEX assurance_snapshots_account_idx ON assurance_snapshots(account_id,created_at DESC,id);
CREATE INDEX assurance_snapshots_project_idx ON assurance_snapshots(account_id,project_code,created_at DESC,id);
