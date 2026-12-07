"""Local-only HTTP smoke test. Requires Wrangler dev on loopback; never accesses production."""
import json
import time
from urllib.request import urlopen
from urllib.error import HTTPError, URLError

ORIGIN = "http://127.0.0.1:8787"
def get(path):
    try:
        with urlopen(ORIGIN + path, timeout=3) as response:
            return response.status, response.read()
    except HTTPError as exc:
        return exc.code, exc.read()

for _ in range(75):
    try:
        status, body = get("/api/health")
        if status == 200:
            break
    except (URLError, TimeoutError):
        pass
    time.sleep(1)
else:
    raise AssertionError("Local Worker failed to start")
assert json.loads(body)["commerce"] == "disabled"
status, body = get("/api/config")
assert status == 200 and json.loads(body) == {"enabled": False}
assert get("/api/accounts")[0] == 503
status, body = get("/customer.html")
assert status == 200 and b"Your Efficiency Labs account" in body
for path in ("/commercial/worker.mjs", "/commercial/migrations/0001_foundation.sql", "/wrangler.local.json", "/.gitignore", "/customer-browser.test.cjs"):
    assert get(path)[0] == 404, path
print("Local Worker routing, disabled commercial access and private-file exclusion passed.")
