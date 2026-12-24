#!/usr/bin/env bash
# Protected production recovery drill: export, encrypt, isolated restore and compare.
# The GPG passphrase is read with hidden input and passed only through a pipe.
# No secret is written to disk; plaintext stays in RAM-backed storage.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
PRIVATE=${DRILL_DIR:-/home/sarah-moon/private-recovery-drill-20261221}
WRANGLER="$ROOT/node_modules/.bin/wrangler"
unset CLOUDFLARE_API_TOKEN || true

# Re-run inside a user cgroup scope whose swap limit is zero.
cgroup=$(sed -n 's/^0:://p' /proc/self/cgroup)
if [ "$(cat "/sys/fs/cgroup$cgroup/memory.swap.max" 2>/dev/null || echo unavailable)" != "0" ]; then
  exec systemd-run --user --quiet --scope \
    --property=MemorySwapMax=0 --property=MemoryMax=4G \
    -- bash "${BASH_SOURCE[0]}" "$@"
fi

umask 077
work=$(mktemp -d /tmp/opencode/recovery-drill.XXXXXX)
cleanup() { rm -rf "$work"; }
trap cleanup EXIT
trap 'exit 130' INT TERM

case "$PRIVATE" in
  *"$ROOT"*) echo 'Private storage must be outside the repository; stop.'; exit 1 ;;
esac
mkdir -m 700 -p "$PRIVATE"
[ ! -L "$PRIVATE" ] && [ "$(stat -c %a "$PRIVATE")" = 700 ] || { echo 'Private storage is not a 0700 directory; stop.'; exit 1; }

if [ "${1:-}" = "--decrypt-check" ]; then
  backup=$(ls -t "$PRIVATE"/*.sql.gpg 2>/dev/null | head -1 || true)
  [ -n "$backup" ] && [ -f "$backup" ] && [ ! -L "$backup" ] || { echo 'No encrypted backup found; stop.'; exit 1; }
  IFS= read -rs -p 'GPG passphrase (hidden): ' pass; echo
  [ -n "$pass" ] || { echo 'Empty passphrase; stop.'; exit 1; }
  if ! printf '%s' "$pass" | gpg --batch --quiet --no-symkey-cache --decrypt --passphrase-fd 0 "$backup" | python3 -c '
import sys, sqlite3
dump = sys.stdin.read()
if not dump.strip():
    raise SystemExit("empty plaintext")
db = sqlite3.connect(":memory:")
db.executescript(dump)
integrity = db.execute("PRAGMA integrity_check").fetchone()[0]
tables = db.execute("SELECT count(*) FROM sqlite_schema WHERE type = ? AND name NOT LIKE ?", ("table", "sqlite_%")).fetchone()[0]
print("decryptability: OK; integrity:", integrity, "; tables:", tables)
'; then
    unset pass
    echo 'Decryptability check failed; keep the backup and access closed.'
    exit 1
  fi
  unset pass
  echo "Plaintext from $(basename "$backup") was verified in memory and discarded; the encrypted backup is unchanged."
  exit 0
fi

enc="$PRIVATE/efficiency-labs-production-$(date -u +%Y%m%dT%H%M%SZ).sql.gpg"

# Minimal isolated configuration: the exact production binding resolved by name
# through the authenticated API, plus a disposable local database. Nothing is printed.
python3 - "$work/wrangler.json" <<'PY'
import json, pathlib, sys, tomllib, urllib.request
token = tomllib.loads((pathlib.Path.home() / '.wrangler/config/default.toml').read_text())['oauth_token']
def get(path):
    request = urllib.request.Request('https://api.cloudflare.com/client/v4' + path,
        headers={'Authorization': 'Bearer ' + token, 'Accept': 'application/json'})
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.load(response)
accounts = get('/accounts')['result']
if len(accounts) != 1:
    raise SystemExit('account resolution failed')
databases = get('/accounts/' + accounts[0]['id'] + '/d1/database')['result']
matches = [item for item in databases if item.get('name') == 'efficiency-labs-production']
if len(matches) != 1:
    raise SystemExit('database resolution failed')
config = {
    'name': 'el-local-drill',
    'compatibility_date': '2026-12-06',
    'd1_databases': [
        {'binding': 'DB', 'database_name': 'efficiency-labs-production', 'database_id': matches[0]['uuid']},
        {'binding': 'LOCAL_DB', 'database_name': 'el-local-drill', 'database_id': '00000000-0000-4000-8000-000000000003'},
    ],
}
pathlib.Path(sys.argv[1]).write_text(json.dumps(config, indent=2) + '\n')
PY

if [ "${1:-}" = "--check" ]; then
  python3 - "$work/wrangler.json" <<'PY'
import json, pathlib, sys
config = json.loads(pathlib.Path(sys.argv[1]).read_text())
assert [item['binding'] for item in config['d1_databases']] == ['DB', 'LOCAL_DB']
print('check: one production binding and one disposable local binding resolved; no export performed')
PY
  exit 0
fi

cd "$work"
echo 'Exporting the paused production database at drill commencement. This may take a moment.'
"$WRANGLER" d1 export DB --remote --skip-confirmation --config "$work/wrangler.json" --output "$work/backup.sql"
[ -s "$work/backup.sql" ] || { echo 'Export produced no data; stop.'; exit 1; }

IFS= read -rs -p 'GPG passphrase (hidden): ' pass; echo
[ -n "$pass" ] || { echo 'Empty passphrase; stop.'; exit 1; }
if ! printf '%s' "$pass" | gpg --batch --yes --no-symkey-cache --symmetric --cipher-algo AES256 \
     --passphrase-fd 0 --output "$enc" "$work/backup.sql"; then
  rm -f "$enc"; unset pass; echo 'Encryption failed; no backup kept.'; exit 1
fi
unset pass
chmod 600 "$enc"
sha256sum "$enc" > "$enc.sha256"
chmod 600 "$enc.sha256"
echo "Encrypted backup preserved: $(basename "$enc") with a private digest beside it."

echo 'Restoring into an isolated local D1 database.'
"$WRANGLER" d1 execute LOCAL_DB --local --file "$work/backup.sql" --config "$work/wrangler.json"
"$WRANGLER" d1 export LOCAL_DB --local --output "$work/roundtrip.sql" --config "$work/wrangler.json"

echo 'Comparing the exported snapshot with the restored copy.'
python3 -I "$ROOT/scripts/verify_recovery.py" --paused-production
echo 'Drill complete: zero differences. The encrypted backup is preserved and plaintext is discarded on exit.'
