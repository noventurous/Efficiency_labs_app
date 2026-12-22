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
# Check actual Wrangler asset responses, not just header source.
with urlopen(ORIGIN+"/customer.html",timeout=3) as response:
    assert response.headers.get("X-Content-Type-Options")=="nosniff"
    assert response.headers.get("X-Frame-Options")=="DENY"
    assert "frame-ancestors 'none'" in response.headers.get("Content-Security-Policy","")
    assert "no-store" in response.headers.get("Cache-Control","")
    assert "noindex" in response.headers.get("X-Robots-Tag","")
with urlopen(ORIGIN+"/api/health",timeout=3) as response:
    assert response.headers.get("Cache-Control")=="no-store"
    assert response.headers.get("X-Frame-Options")=="DENY"
for path in ("/_headers", "/commercial/worker.mjs", "/commercial/migrations/0001_foundation.sql", "/wrangler.local.json", "/.gitignore", "/customer-browser.test.cjs", "/dailyspark", "/dailyspark.html"):
    assert get(path)[0] == 404, path
for path, ctype in (("/favicon.ico","image/"),("/favicon.svg","image/svg+xml"),("/favicon-16x16.png","image/png"),("/favicon-32x32.png","image/png"),("/apple-touch-icon.png","image/png")):
    with urlopen(ORIGIN+path,timeout=3) as response:
        assert response.status==200 and response.headers.get("Content-Type","").startswith(ctype), (path,response.headers.get("Content-Type"))
print("Local Worker routing, favicon formats, disabled commercial access and private-file exclusion passed.")

import os
if os.environ.get("COMPILED_GUIDE_DIR"):
    status,body=get("/field-guide-full.html")
    assert status==200 and b'src="field-guide.js"' in body and b'type="text/babel"' not in body
    for path in ("/field-guide.js","/field-guide.css","/vendor/lucide.js","/vendor/react.production.min.js","/vendor/react-dom.production.min.js","/vendor/lucide-LICENSE"):
        assert get(path)[0]==200,path
    for path in ("/build-evidence.json","/commercial/guide-build/package-lock.json","/commercial/guide-build/approved-evidence.json","/guide-candidate/field-guide.js"):
        assert get(path)[0]==404,path
    print("Compiled guide actual local Worker asset boundary passed.")

if os.environ.get("COMPILED_GUIDE_DIR"):
    from pathlib import Path
    expected=(Path(__file__).resolve().parent.parent/"commercial/guide-build/csp.txt").read_text().strip()
    for path in ("/field-guide-full.html","/field-guide-full"):
        with urlopen(ORIGIN+path,timeout=3) as response:
            assert response.headers.get("Content-Security-Policy-Report-Only")==expected,path
            assert "frame-ancestors 'none'" in response.headers.get("Content-Security-Policy",""),path
    for path in ("/customer.html","/index.html")+(() if os.environ.get("LOCAL_MEDIA_DIR") else ("/auditpilot/index.html",)):
        with urlopen(ORIGIN+path,timeout=3) as response:
            assert response.headers.get("Content-Security-Policy-Report-Only") is None,path
    print("Report-only CSP scoped to compiled Field Guide routes; other pages unaffected.")

if os.environ.get("LOCAL_MEDIA_DIR"):
    from pathlib import Path
    import hashlib
    evidence=json.loads((Path(__file__).resolve().parent.parent/"commercial/auditpilot-build/approved-evidence.json").read_text())
    for item in evidence["files"]:
        status,body=get("/auditpilot/"+item["path"])
        assert status==200 and hashlib.sha256(body).hexdigest()==item["sha256"],item["path"]
    status,notice=get("/auditpilot/vendor/THIRD_PARTY_NOTICE.txt")
    expected=json.loads((Path(__file__).resolve().parent.parent/"commercial/auditpilot-build/notice-sources.json").read_text())
    assert status==200 and hashlib.sha256(notice).hexdigest()==expected["noticeSha256"]
    assert get("/commercial/auditpilot-build/notice-sources.json")[0]==404
    for path in ("/commercial/auditpilot-build/approved-evidence.json","/commercial/auditpilot-build/package-lock.json","/commercial/auditpilot-build/build.mjs","/auditpilot/vendor/candidate-evidence.json"):
        assert get(path)[0]==404,path
    print(f"Local Worker served all {len(evidence['files'])} reviewed media files; private build files excluded.")

if os.environ.get("LOCAL_MEDIA_DIR"):
    from pathlib import Path
    policy=(Path(__file__).resolve().parent.parent/"commercial/auditpilot-build/csp.txt").read_text().strip()
    for path in ("/auditpilot/","/auditpilot/index.html","/auditpilot/vendor/ocr/worker.min.js"):
        with urlopen(ORIGIN+path,timeout=5) as response:
            assert response.headers.get("Content-Security-Policy-Report-Only")==policy,path
    print("AuditPilot report-only policy present on local Worker page and OCR worker.")
