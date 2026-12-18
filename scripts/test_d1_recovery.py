"""Exercise Wrangler export and import using disposable synthetic local D1 only."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import tempfile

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


def exercise(root):
    source, restored = root / "source", root / "restored"
    for side in (source, restored):
        side.mkdir()
        (side / "wrangler.json").write_text(json.dumps(CONFIG))
        shutil.copytree(ROOT / "commercial/migrations", side / "migrations")

    def run(side, command, *args):
        return subprocess.check_output(
            [WRANGLER, "d1", *command.split(), "DB", "--local", *args],
            cwd=side, text=True, timeout=120,
            env={**os.environ, "WRANGLER_SEND_METRICS": "false",
                 "WRANGLER_LOG_PATH": str(root / "log")},
        )

    run(source, "migrations apply")
    run(source, "execute", "--command",
        "INSERT INTO accounts(id,created_at) VALUES ('fixture',1);"
        "INSERT INTO retention_review_evidence(account_id,invalid_through) VALUES ('fixture',123);")
    backup, check = root / "backup.sql", root / "roundtrip.sql"
    run(source, "export", "--output", backup)
    digest = hashlib.sha256(backup.read_bytes()).digest()
    run(restored, "execute", "--file", backup)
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
    query = "SELECT legal_hold,invalid_through FROM retention_review_v3"
    result, = json.loads(run(restored, "execute", "--json", "--command", query))
    if not result["success"] or result["results"] != [{"legal_hold": 1, "invalid_through": 123}]:
        raise RuntimeError("Missing restored retention safeguards")
    print("Local D1 recovery passed. Identical exports, integrity, foreign keys and holds verified.")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="el-recovery-") as directory:
        exercise(Path(directory))
