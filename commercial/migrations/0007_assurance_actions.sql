-- Additive improvement tracker. Historical assessments and billing remain unchanged.
CREATE TABLE assurance_actions (
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 project_code TEXT NOT NULL CHECK(length(project_code) BETWEEN 1 AND 80),
 control_id TEXT NOT NULL CHECK(control_id IN ('A01','A02','A03','A04','A05','A06','O01','O02','O03','O04')),
 snapshot_id TEXT NOT NULL REFERENCES assurance_snapshots(id) ON DELETE CASCADE,
 state TEXT NOT NULL CHECK(state IN ('todo','doing','blocked','done')),
 owner_role TEXT NOT NULL DEFAULT '' CHECK(length(owner_role)<=80),
 due_date TEXT NOT NULL DEFAULT '' CHECK(length(due_date) IN (0,10)),
 evidence_ref TEXT NOT NULL DEFAULT '' CHECK(length(evidence_ref)<=160),
 revision INTEGER NOT NULL CHECK(revision>=1),
 updated_at INTEGER NOT NULL CHECK(updated_at>=0),
 PRIMARY KEY(account_id,project_code,control_id),
 CHECK(state<>'done' OR (length(owner_role)>0 AND length(evidence_ref)>0))
);
