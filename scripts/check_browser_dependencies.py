"""Check audit manifest matches known executable CDN entry points; no network."""
import json
from pathlib import Path
from html.parser import HTMLParser
ROOT=Path(__file__).resolve().parent.parent
manifest=json.loads((ROOT/"commercial/browser-audit/package.json").read_text())["dependencies"]
class Scripts(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls=[]
    def handle_starttag(self,tag,attrs):
        src=dict(attrs).get("src","")
        if tag=="script" and src.startswith(("https://","http://","//")):
            self.urls.append(src)
guide=Scripts()
guide.feed((ROOT/"field-guide-full.html").read_text())
expected=[
    "https://cdn.tailwindcss.com",
    "https://unpkg.com/react@"+manifest["react"]+"/umd/react.production.min.js",
    "https://unpkg.com/react-dom@"+manifest["react-dom"]+"/umd/react-dom.production.min.js",
    "https://unpkg.com/@babel/standalone@"+manifest["@babel/standalone"]+"/babel.min.js",
    "https://unpkg.com/lucide@"+manifest["lucide"],
]
assert sorted(guide.urls)==sorted(expected), "Guide external script inventory changed; update manifest/review"
demo=Scripts()
demo.feed((ROOT/"demo.html").read_text())
assert sorted(demo.urls)==sorted(expected[1:4]), "Unexpected demo dependency"
config=(ROOT/"auditpilot/config.js").read_text()
for pkg, suffix in [("tesseract.js","/dist/tesseract.esm.min.js"),("jspdf","/+esm")]:
    assert "https://cdn.jsdelivr.net/npm/"+pkg+"@"+manifest[pkg]+suffix in config, pkg
assert set(manifest)=={"react","react-dom","@babel/standalone","lucide","tesseract.js","jspdf"}
print("Six pinned browser entry points match manifest. Static builds use compiled Tailwind. Managed Clerk runtime remains under review.")
