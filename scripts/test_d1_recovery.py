"""Exercise Wrangler export and import using disposable synthetic local D1 only."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
WRANGLER = ROOT / "node_modules/.bin/wrangler"
CONFIG = {
    "name": "el-recovery",
    "compatibility_date": "2026-01-01",
    "d1_databases": [{
        "binding": "DB", "database_name": "el-local",
        "database_id": "00000000-0000-4000-8000-000000000001",
        "migrations_dir": "migrations",
    }],
}


def seed_sql():
    # Fictional production-mode boundary for the two synthetic workspaces only.
    yield """INSERT INTO deployment_boundary VALUES
        (1,'production','https://app.recovery.test','https://id.recovery.test');
        UPDATE products SET enabled=1 WHERE sku='assurance-professional';"""
    for i, state in enumerate(("active", "revoked"), start=1):
        account = f"00000000-0000-4000-8000-{i:012d}"
        yield f"""
        INSERT INTO accounts(id,created_at) VALUES ('{account}',1);
        INSERT INTO identities VALUES ('id{i}','https://id.recovery.test','user_fixture{i}',1);
        INSERT INTO memberships(account_id,identity_id,role) VALUES ('{account}','id{i}','owner');
        INSERT INTO billing_customers VALUES ('{account}','cus_fixture{i}');
        INSERT INTO checkout_requests VALUES ('order{i}','{account}','assurance-professional','cs_live_fixture{i}',unixepoch()-120);
        INSERT INTO test_checkout_orders VALUES ('order{i}','{account}','assurance-professional','price_fixture',
            14900,'cad',unixepoch()-120,'cus_fixture{i}','cs_live_fixture{i}','pi_fixture{i}',unixepoch()-60);
        INSERT INTO entitlements SELECT account_id,sku,'payment',payment_intent_id,'{state}',fulfilled_at,
            unixepoch(fulfilled_at,'unixepoch','+12 months'),unixepoch() FROM test_checkout_orders WHERE id='order{i}';
        INSERT INTO payment_events VALUES ('evt_fixture{i}','checkout.session.completed',unixepoch()-60,unixepoch(),'applied');
        """
    yield """INSERT INTO test_payment_holds VALUES ('order2','pi_fixture2','refund',unixepoch());
        INSERT INTO payment_events VALUES ('evt_refund','charge.refunded',unixepoch(),unixepoch(),'applied');
        INSERT INTO retention_review_evidence(account_id,invalid_through)
            SELECT account_id,123 FROM test_checkout_orders WHERE id='order2';"""


def exercise(root):
    source, restored = root / "source", root / "restored"
    for side in (source, restored):
        side.mkdir()
        (side / "wrangler.json").write_text(json.dumps(CONFIG))
        shutil.copytree(ROOT / "commercial/migrations", side / "migrations")

    env = {"PATH": os.environ["PATH"], "HOME": str(root), "WRANGLER_SEND_METRICS": "false",
           "WRANGLER_LOG_PATH": str(root / "log"), "CI": "true"}

    def run(side, command, *args):
        return subprocess.check_output(
            [WRANGLER, "d1", *command.split(), "DB", "--local", *args],
            cwd=side, text=True, timeout=120,
            env=env,
        )

    def workspace(side):
        module = (ROOT / "commercial/recovery-exercise.mjs").as_uri()
        # Avoid forcing ES module input on Wrangler's CommonJS worker threads.
        code = f"import({json.dumps(module)}).then(m => m.localWorkspace('{side.name}'))"
        subprocess.run(["node", "--eval", code], check=True,
                       cwd=side, env=env, timeout=90)

    run(source, "migrations apply")
    run(source, "execute", "--command", "\n".join(seed_sql()))
    workspace(source)
    backup, check = root / "backup.sql", root / "roundtrip.sql"
    run(source, "export", "--output", backup)
    digest = hashlib.sha256(backup.read_bytes()).digest()
    start = time.monotonic()
    run(restored, "execute", "--file", backup)
    workspace(restored)
    run(restored, "export", "--output", check)
    if not backup.stat().st_size or hashlib.sha256(check.read_bytes()).digest() != digest:
        raise RuntimeError("Local D1 export mismatch")
    # Wrangler local D1 rejected PRAGMA integrity_check. Inspect its re-export in SQLite.
    db = sqlite3.connect(":memory:")
    try:
        db.executescript(check.read_text())
        if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
            raise RuntimeError("Invalid re-export")
        if db.execute("PRAGMA foreign_key_check").fetchall():
            raise RuntimeError("Broken foreign keys")
    finally:
        db.close()
    query = "SELECT legal_hold,invalid_through FROM retention_review_v3 WHERE invalid_through IS NOT NULL"
    result, = json.loads(run(restored, "execute", "--json", "--command", query))
    if not result["success"] or result["results"] != [{"legal_hold": 1, "invalid_through": 123}]:
        raise RuntimeError("Missing restored retention safeguards")
    print(f"Local D1 recovery passed in {time.monotonic() - start:.1f}s from import. "
          "Identical exports, integrity, foreign keys, workspace records, isolation and refund denial verified.")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="el-recovery-") as directory:
        exercise(Path(directory))
