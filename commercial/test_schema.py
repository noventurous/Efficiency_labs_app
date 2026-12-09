"""Local SQLite constraint tests; actual Cloudflare D1 migration remains a release gate."""
import sqlite3
from pathlib import Path
db=sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
db.executescript(Path("commercial/migrations/0001_foundation.sql").read_text())
def rejects(query, params=()):
    try:
        db.execute(query,params)
    except sqlite3.IntegrityError:
        return
    raise AssertionError("Expected constraint rejection: "+query)
db.executemany("INSERT INTO accounts(id,created_at) VALUES (?,1)",[("a",),("b",)])
db.executemany("INSERT INTO identities VALUES (?,'issuer',?,1)",[("i1","sub1"),("i2","sub2")])
rejects("INSERT INTO identities VALUES ('i3','issuer','sub1',1)")
db.executemany("INSERT INTO memberships(account_id,identity_id,role) VALUES (?,?,'owner')",[("a","i1"),("b","i2")])
rejects("INSERT INTO memberships(account_id,identity_id,role) VALUES ('unknown','i1','owner')")
rejects("INSERT INTO memberships(account_id,identity_id,role) VALUES ('a','i2','admin')")
assert db.execute("SELECT count(*) FROM products WHERE enabled=1").fetchone()[0]==0
db.execute("INSERT INTO billing_customers VALUES ('a','cus_test_a')")
rejects("INSERT INTO billing_customers VALUES ('b','cus_test_a')")
db.execute("INSERT INTO checkout_requests VALUES ('req','a','auditpilot-pro','cs_test_a',1)")
rejects("INSERT INTO checkout_requests VALUES ('req2','b','auditpilot-pro','cs_test_a',1)")
db.execute("INSERT INTO entitlements VALUES ('a','auditpilot-pro','subscription','sub_test','active',10,100,10)")
rejects("INSERT INTO entitlements VALUES ('a','auditpilot-pro','subscription','sub_bad','active',10,NULL,10)")
rejects("INSERT INTO entitlements VALUES ('a','auditpilot-pro','subscription','sub_bad','active',10,9,10)")
rejects("INSERT INTO entitlements VALUES ('b','auditpilot-pro','subscription','sub_test','active',10,100,10)")
rejects("INSERT INTO entitlements VALUES ('a','invalid','payment','pi_test','active',1,NULL,1)")
def authorized(identity,account,sku,now):
    return bool(db.execute("SELECT 1 FROM membership_entitlements WHERE identity_id=? AND account_id=? AND sku=? AND valid_from<=? AND (valid_until IS NULL OR valid_until>?) LIMIT 1",(identity,account,sku,now,now)).fetchone())
assert not authorized("i1","a","auditpilot-pro",20)
db.execute("UPDATE products SET enabled=1 WHERE sku='auditpilot-pro'")
assert authorized("i1","a","auditpilot-pro",20)
assert not authorized("i2","a","auditpilot-pro",20)
assert not authorized("i1","b","auditpilot-pro",20)
assert not authorized("i1","a","auditpilot-firm",20)
assert not authorized("i1","a","auditpilot-pro",9)
assert not authorized("i1","a","auditpilot-pro",100)
db.execute("UPDATE memberships SET status='revoked' WHERE account_id='a'")
assert not authorized("i1","a","auditpilot-pro",20)
db.execute("UPDATE memberships SET status='active' WHERE account_id='a'")
db.execute("UPDATE accounts SET status='suspended' WHERE id='a'")
assert not authorized("i1","a","auditpilot-pro",20)
db.execute("UPDATE accounts SET status='active' WHERE id='a'")
db.execute("UPDATE entitlements SET state='revoked' WHERE account_id='a'")
assert not authorized("i1","a","auditpilot-pro",20)
db.execute("INSERT INTO payment_events VALUES ('evt1','test',1,2,'applied')")
rejects("INSERT INTO payment_events VALUES ('evt1','test',1,2,'applied')")
assert db.execute("PRAGMA foreign_key_check").fetchall()==[]
print("Foundation schema: catalog disabled by default, identity uniqueness, account isolation, entitlement expiry/revocation, and event deduplication constraints passed (SQLite).")

# Upgrade with an existing historical row, preserving its ID, values and rowid.
db.executescript(Path("commercial/migrations/0002_assurance_snapshots.sql").read_text())
db.execute("INSERT INTO assurance_snapshots VALUES ('legacy','a','AI-TEST-01','EL-TRACK-1','{}',24,8,6,'HOLD',1)")
old=db.execute("SELECT rowid,* FROM assurance_snapshots").fetchall()
db.executescript(Path("commercial/migrations/0006_project_names.sql").read_text())
assert db.execute("SELECT rowid,* FROM assurance_snapshots").fetchall()==old
db.execute("INSERT INTO assurance_snapshots VALUES ('new','a','Customer service AI pilot – phase 1','EL-TRACK-1','{}',24,8,6,'HOLD',1)")
rejects("INSERT INTO assurance_snapshots VALUES ('too-long','a',?,'EL-TRACK-1','{}',24,8,6,'HOLD',1)",("X"*81,))
assert db.execute("PRAGMA foreign_key_check").fetchall()==[]
print("Project name migration preserved legacy records and accepted natural names.")

# Additive action migration leaves prior rows untouched.
before=db.execute("SELECT * FROM assurance_snapshots ORDER BY id").fetchall()
db.executescript(Path("commercial/migrations/0007_assurance_actions.sql").read_text())
assert db.execute("SELECT * FROM assurance_snapshots ORDER BY id").fetchall()==before
rejects("INSERT INTO assurance_actions VALUES ('a','AI-TEST-01','A01','legacy','done','','','','1',1)")
assert db.execute("PRAGMA foreign_key_check").fetchall()==[]
