from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_preview import build,PUBLIC
root=build()
files={str(p.relative_to(root)) for p in root.rglob("*") if p.is_file()}
assert files==set(PUBLIC)|{".nojekyll"}
assert not any(n.startswith(("commercial/",".github/","scripts/")) or n.endswith((".cjs",".mjs",".sql",".md")) for n in files)
assert (root/"auditpilot/config.js").read_text().count("STRIPE_")==4
assert "buy.stripe.com/" not in (root/"auditpilot/config.js").read_text()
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
