"""Compare two private D1 exports offline. No provider access or row output."""
import hashlib
import json
from pathlib import Path
import sqlite3
import sys
import time


def require(ok):
    if not ok:
        raise ValueError()


def allow_dump(action, name, value, database, via):
    # Only the D1 dump format in a fresh in-memory main database. In particular
    # deny ATTACH, arbitrary PRAGMAs, extension loading and trigger execution.
    if via is not None or database not in (None, "main"):
        return sqlite3.SQLITE_DENY
    allowed = (
        action in (sqlite3.SQLITE_CREATE_TABLE, sqlite3.SQLITE_CREATE_INDEX,
                   sqlite3.SQLITE_CREATE_VIEW, sqlite3.SQLITE_CREATE_TRIGGER,
                   sqlite3.SQLITE_INSERT, sqlite3.SQLITE_READ, sqlite3.SQLITE_REINDEX)
        or (action == sqlite3.SQLITE_UPDATE and name == "sqlite_master")
        or (action == sqlite3.SQLITE_DELETE and name == "sqlite_sequence")
        or (action == sqlite3.SQLITE_PRAGMA and name == "defer_foreign_keys"
            and value in ("TRUE", "ON", "1"))
        or (action == sqlite3.SQLITE_FUNCTION and value in ("length", "like", "json_valid", "unhex"))
    )
    return sqlite3.SQLITE_OK if allowed else sqlite3.SQLITE_DENY


def table_state(db, name):
    quoted = '"' + name.replace('"', '""') + '"'
    hashes = []
    for row in db.execute("SELECT * FROM " + quoted):
        data = json.dumps(row, default=lambda blob: {"blob": blob.hex()}, allow_nan=False)
        hashes.append(hashlib.sha256(data.encode()).digest())
    # D1 need not emit rows in the same order. Preserve multiplicity.
    return len(hashes), hashlib.sha256(b"".join(sorted(hashes))).digest()


def snapshot(path, production):
    db = sqlite3.connect(":memory:")
    try:
        db.execute("PRAGMA temp_store=MEMORY")
        db.execute("PRAGMA trusted_schema=OFF")
        db.set_authorizer(allow_dump)
        db.executescript(path.read_text(encoding="utf-8"))
        db.set_authorizer(None)
        db.execute("PRAGMA query_only=ON")
        require(db.execute("PRAGMA integrity_check").fetchall() == [("ok",)])
        require(db.execute("PRAGMA foreign_key_check").fetchone() is None)
        schema = db.execute("""
            SELECT type,name,tbl_name,sql FROM sqlite_schema
            WHERE name NOT GLOB 'sqlite_*' ORDER BY type,name
        """).fetchall()
        tables = {name for kind, name, _, _ in schema if kind == "table"}
        require({"accounts", "identities", "memberships", "products", "billing_customers",
                 "checkout_requests", "test_checkout_orders", "payment_events", "entitlements",
                 "test_payment_holds", "assurance_snapshots", "assurance_actions",
                 "privacy_requests"} <= tables)
        require("acceptance_fixture" not in tables)
        marker = []
        if "deployment_boundary" in tables:
            marker = db.execute("SELECT id,mode,origin,issuer FROM deployment_boundary").fetchall()
        if production:
            require(marker == [(1, "production", "https://efficiencylabs.ca", "https://clerk.efficiencylabs.ca")])
            require(db.execute("SELECT count(*),sum(enabled) FROM products").fetchone() == (5, 0))
        else:
            require(not marker)
            # The known staging refund must survive recovery, even if an
            # unrelated adverse event arrived before its order was fulfilled.
            require(db.execute("""
                SELECT 1 FROM test_payment_holds h
                JOIN test_checkout_orders o ON o.id=h.order_id AND o.payment_intent_id=h.payment_intent_id
                JOIN entitlements e ON e.account_id=o.account_id AND e.sku=o.sku
                  AND e.source_kind='payment' AND e.source_id=o.payment_intent_id
                WHERE h.reason='refund' AND o.fulfilled_at IS NOT NULL AND e.state='revoked'
            """).fetchone())
            require(db.execute("""
                SELECT 1 FROM test_payment_holds h
                JOIN test_checkout_orders o ON o.id=h.order_id
                JOIN entitlements e ON e.account_id=o.account_id
                WHERE h.reason='refund' AND e.state='active'
                  AND e.sku IN ('assurance-professional','assurance-transformation')
            """).fetchone() is None)
        require(db.execute("""
            SELECT 1 FROM test_payment_holds h
            LEFT JOIN test_checkout_orders o ON o.id=h.order_id
            LEFT JOIN entitlements e ON e.account_id=o.account_id AND e.sku=o.sku
              AND e.source_kind='payment' AND e.source_id=h.payment_intent_id
            WHERE o.id IS NULL OR (e.state IS NOT NULL AND e.state!='revoked')
               OR (o.fulfilled_at IS NOT NULL AND
                   (o.payment_intent_id IS NOT h.payment_intent_id OR e.state IS NOT 'revoked'))
        """).fetchone() is None)
        if db.execute("SELECT 1 FROM sqlite_schema WHERE name='sqlite_sequence'").fetchone():
            tables.add("sqlite_sequence")
        return schema, {name: table_state(db, name) for name in tables}
    finally:
        db.close()


def main():
    stage = "private inputs"
    start = time.monotonic()
    try:
        require(sys.argv[1:] in (["--refunded-staging"], ["--paused-production"]))
        production = sys.argv[1] == "--paused-production"
        directory = Path.cwd()
        require(not directory.is_relative_to(Path(__file__).resolve().parents[1]))
        require(directory.stat().st_mode & 0o077 == 0)
        first, second = directory / "backup.sql", directory / "roundtrip.sql"
        require(all(p.is_file() and not p.is_symlink() for p in (first, second)))
        require(not first.samefile(second))
        stage = "backup integrity and access"
        schema, rows = snapshot(first, production)
        stage = "restored integrity and access"
        restored_schema, restored_rows = snapshot(second, production)
        stage = "schema comparison"
        require(schema == restored_schema)
        stage = "row comparison"
        require(rows == restored_rows)
    except Exception:
        print("Recovery comparison stopped at " + stage + ". Keep access closed.")
        return 1
    print(f"Recovery comparison PASS. Verification took {time.monotonic() - start:.2f} seconds.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
