from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_preview import verified_notice,build,standalone_auditpilot,PUBLIC,COMPILED_EXTRA,MEDIA_EXTRA,FAVICON
import os
candidate=os.environ.get('COMPILED_GUIDE_DIR')
media=os.environ.get('LOCAL_MEDIA_DIR')
root=build(candidate,media)
files={str(p.relative_to(root)) for p in root.rglob("*") if p.is_file()}
assert files==set(PUBLIC)|{".nojekyll","field-guide.css"}|(set(COMPILED_EXTRA)|{"demo-app.js"} if candidate else set())|(set(MEDIA_EXTRA) if media else set())
for page,css in [("demo","demo"),("readiness","readiness"),("field-guide-full","field-guide")]:
    html=(root/(page+".html")).read_text()
    assert f'href="{css}.css"' in html and (root/(css+".css")).stat().st_size>10000
if candidate:
    demo=(root/"demo.html").read_text()
    assert "unpkg.com" not in demo and "text/babel" not in demo and 'src="demo-app.js"' in demo
for page in root.rglob("*.html"):
    assert "cdn.tailwindcss.com" not in page.read_text(),page
assert not any(n.startswith(("commercial/",".github/","scripts/")) or (n.endswith((".cjs",".mjs",".sql",".md")) and n not in MEDIA_EXTRA) for n in files)
assert (root/"auditpilot/config.js").read_text().count("STRIPE_")==4
for name in ("index.html","auditpilot/config.js","auditpilot/index.html","auditpilot/app.js"):
    page=(root/name).read_text()
    assert not any(part in page for part in ("buy.stripe.com","checkout.stripe.com","data-checkout","data-billing","View AuditPilot plans")),name
assert "dailyspark.html" not in files
assert (root/"index.html").is_file()
from html.parser import HTMLParser
class Navigation(HTMLParser):
    def __init__(self):
        super().__init__(); self.inside=False; self.links=[]
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if tag=="nav" and attrs.get("aria-label")=="Efficiency Labs navigation": self.inside=True
        if tag=="a" and self.inside: self.links.append(attrs.get("href"))
    def handle_endtag(self,tag):
        if tag=="nav": self.inside=False
for name in ("index.html","portfolio.html","assurance.html","field-guide.html","field-guide-full.html","methodology.html","customer.html","readiness.html","auditpilot/index.html","learn-cheatsheets.html"):
    p=Navigation(); p.feed((root/name).read_text())
    prefix="../" if name.startswith("auditpilot/") else ""
    assert p.links==[prefix+x for x in ("field-guide.html","assurance.html","portfolio.html","methodology.html","index.html#products","customer.html")], (name,p.links)
    for href in p.links:
        assert ((root/name).parent/href.split("#")[0]).is_file(), (name,href)
assert (root/"site-navigation.css").is_file()
print("Static preview allowlist and disabled-checkout configuration checks passed.")

import csv
for control in ["a01","a02","a03","a04","a05","a06","o01","o02","o03","o04"]:
    guide=(root/"learn-cheatsheets.html").read_text()
    assert 'id="guide-'+control+'"' in guide
    assert 'href="learning-templates/'+control+'.csv"' in guide
    with (root/"learning-templates"/(control+".csv")).open(newline="") as f:
        rows=list(csv.reader(f))
    assert len(rows)==3 and len(rows[0])>=7 and all(len(r)==len(rows[0]) for r in rows)
assert "learn-cheatsheets.html" in (root/"field-guide.html").read_text()
assert "learn-cheatsheets.html" in (root/"field-guide-full.html").read_text()

headers=(root/"_headers").read_text()
for h in ("X-Content-Type-Options: nosniff","X-Frame-Options: DENY","frame-ancestors 'none'","Cache-Control: no-store","X-Robots-Tag: noindex"):
    assert h in headers,h
assert "Cloudflare D1" in (root/"methodology.html").read_text()
assert "No accounts or payment enforcement in this preview" not in (root/"methodology.html").read_text()

if candidate:
    import tempfile,shutil
    shell=(root/"field-guide-full.html").read_text()
    assert 'type="text/babel"' not in shell and 'https://cdn.tailwindcss.com' not in shell and 'https://unpkg.com/' not in shell
    assert 'src="field-guide.js"' in shell and 'href="field-guide.css"' in shell
    assert not (root/"build-evidence.json").exists()
    with tempfile.TemporaryDirectory() as tmp:
        altered=Path(tmp)/"candidate"
        shutil.copytree(candidate,altered)
        with (altered/"field-guide.js").open("a") as f: f.write("\n// tampered")
        try: build(altered,media)
        except RuntimeError as exc: assert "hash mismatch" in str(exc)
        else: raise AssertionError("Accepted altered compiled asset")
        assert (root/"field-guide-full.html").read_text()==shell
    print("Approved compiled guide release boundary and tamper rejection passed.")

policy=(Path(__file__).resolve().parent.parent/"commercial/guide-build/csp.txt").read_text().strip()
if candidate:
    assert headers.count("Content-Security-Policy-Report-Only: "+policy)==2
    for route in ("/field-guide-full.html","/field-guide-full"):
        assert route+"\n  Content-Security-Policy-Report-Only: "+policy in headers
else:
    assert "/field-guide-full.html\n  Content-Security-Policy-Report-Only:" not in headers
assert "script-src 'self'" in policy and "connect-src 'none'" in policy
assert "'unsafe-eval'" not in policy

if media:
    import tempfile,shutil
    config=(root/"auditpilot/config.js").read_text()
    assert "https://cdn.jsdelivr.net/" not in config
    assert "./vendor/ocr/ocr-module.js" in config and "./vendor/pdf-module.js" in config
    sources=Path(__file__).resolve().parent.parent/"commercial/auditpilot-build"
    notice=(root/"auditpilot/vendor/THIRD_PARTY_NOTICE.txt").read_bytes()
    assert notice==verified_notice(sources)
    assert b"Independent JPEG Group" in notice and b"tessdata_best-LICENSE" in notice
    with tempfile.TemporaryDirectory() as tmp:
        standalone=standalone_auditpilot(root,Path(tmp)/"standalone")
        standalone_files={str(p.relative_to(standalone)) for p in standalone.rglob("*") if p.is_file()}
        assert standalone_files=={n.removeprefix("auditpilot/") for n in files if n.startswith("auditpilot/")}|{"_headers","site-navigation.css"}|set(FAVICON)
        for name in standalone_files-{"_headers","index.html","site-navigation.css",*FAVICON}:
            assert (standalone/name).read_bytes()==(root/"auditpilot"/name).read_bytes()
        for name in FAVICON:
            assert (standalone/name).read_bytes()==(root/name).read_bytes()
        html=(standalone/"index.html").read_text()
        assert 'href="https://efficiencylabs.ca/customer.html"' in html and 'href="site-navigation.css"' in html
        assert 'href="vendor/THIRD_PARTY_NOTICE.txt"' in html and '../' not in html
        assert 'Content-Security-Policy-Report-Only:' in (standalone/"_headers").read_text()
    with tempfile.TemporaryDirectory() as tmp:
        altered=Path(tmp)
        shutil.copyfile(sources/"notice-sources.json",altered/"notice-sources.json")
        (altered/"THIRD_PARTY_NOTICE.txt").write_bytes(notice[:-1])
        try: verified_notice(altered)
        except RuntimeError as exc: assert "attribution hash mismatch" in str(exc)
        else: raise AssertionError("Accepted altered notice")
    with tempfile.TemporaryDirectory() as tmp:
        altered=Path(tmp)/"media"
        shutil.copytree(media,altered)
        with (altered/"vendor/pdf-module.js").open("a") as f: f.write("\n// tampered")
        try: build(candidate,altered)
        except RuntimeError as exc: assert "hash mismatch" in str(exc)
        else: raise AssertionError("Accepted altered local media")
        assert (root/"auditpilot/config.js").read_text()==config
    print("Approved local media release boundary and tamper rejection passed.")

if media:
    policy=(Path(__file__).resolve().parent.parent/"commercial/auditpilot-build/csp.txt").read_text().strip()
    for route in ("/auditpilot/","/auditpilot","/auditpilot/index.html","/auditpilot/vendor/ocr/worker.min.js"):
        assert route+"\n  Content-Security-Policy-Report-Only: "+policy in headers
    assert "'unsafe-eval'" not in policy and "'wasm-unsafe-eval'" in policy
