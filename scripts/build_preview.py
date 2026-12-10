"""Build an explicitly allowlisted preview; never copy the repository wholesale."""
import shutil
import argparse
import hashlib
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
PUBLIC=(
 "_headers",
 "index.html","customer.html","customer.js","customer.css","gap-risks.js","site-navigation.css","studio.css","assurance.html","assurance.js","engine.js","field-guide.html",
 "field-guide-full.html","learn-cheatsheets.html","learn-cheatsheets.css","learn-cheatsheets.js",
 "learning-templates/a01.csv","learning-templates/a02.csv","learning-templates/a03.csv","learning-templates/a04.csv","learning-templates/a05.csv","learning-templates/a06.csv","learning-templates/o01.csv","learning-templates/o02.csv","learning-templates/o03.csv","learning-templates/o04.csv",
 "methodology.html","portfolio.html","readiness.html",
 "dailyspark.html","demo.html","sample-report.html","success.html","tier-1.html",
 "tier-2.html","tier-3.html","auditpilot/index.html","auditpilot/app.js",
 "auditpilot/demo.js","auditpilot/config.js","auditpilot/style.css",
 "auditpilot/assets/logo.svg","auditpilot/assets/hero.svg","auditpilot/robots.txt",
)
COMPILED_EXTRA=(
 "field-guide.js","field-guide.css",
 "vendor/lucide-LICENSE","vendor/lucide.js",
 "vendor/react-LICENSE","vendor/react-dom-LICENSE",
 "vendor/react-dom.production.min.js","vendor/react.production.min.js",
)
def verified_guide(candidate):
    """Accept only the exact artifact tested and reviewed; never publish its lock/evidence."""
    candidate=Path(candidate)
    if candidate.is_symlink() or not candidate.is_dir():
        raise RuntimeError("Invalid compiled guide directory")
    candidate=candidate.resolve()
    approved=json.loads((ROOT/"commercial/guide-build/approved-evidence.json").read_text())
    sha=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
    if sha(ROOT/"field-guide-full.html")!=approved["sourceSha256"]:
        raise RuntimeError("Field Guide source changed; review a new candidate")
    if sha(ROOT/"site-navigation.css")!=next(x["sha256"] for x in approved["files"] if x["path"]=="site-navigation.css"):
        raise RuntimeError("Field Guide navigation changed; review a new candidate")
    manifest=candidate/"build-evidence.json"
    if manifest.is_symlink() or json.loads(manifest.read_text())!=approved:
        raise RuntimeError("Compiled guide evidence differs from approved CI artifact")
    expected=set(COMPILED_EXTRA)|{"field-guide-full.html","site-navigation.css"}
    if {x["path"] for x in approved["files"]}!=expected or len(approved["files"])!=len(expected):
        raise RuntimeError("Unexpected compiled guide manifest")
    actual={str(p.relative_to(candidate)) for p in candidate.rglob("*") if p.is_file()}
    if actual!=expected|{"build-evidence.json"} or any(p.is_symlink() for p in candidate.rglob("*")):
        raise RuntimeError("Unexpected candidate contents")
    for item in approved["files"]:
        source=candidate/item["path"]
        if not source.is_file() or not source.resolve().is_relative_to(candidate) or sha(source)!=item["sha256"]:
            raise RuntimeError("Compiled guide asset hash mismatch: "+item["path"])
    return candidate
def build(compiled_guide=None):
    # Validate before touching existing dist; no unreviewed fallback in compiled mode.
    candidate=verified_guide(compiled_guide) if compiled_guide is not None else None
    dest=ROOT/"dist"
    if dest.is_symlink(): raise RuntimeError("Refusing symlinked output directory")
    if dest.exists(): shutil.rmtree(dest)
    for name in PUBLIC+(COMPILED_EXTRA if candidate else ()):
        source=(candidate if candidate and (name=="field-guide-full.html" or name in COMPILED_EXTRA) else ROOT)/name
        if not source.is_file() or source.is_symlink() or not source.resolve().is_relative_to(candidate if candidate and (name=="field-guide-full.html" or name in COMPILED_EXTRA) else ROOT):
            raise RuntimeError("Invalid or missing public asset: "+name)
        target=dest/name
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(source,target)
    if candidate:
        # Only compiled release routes receive this report-only policy. The old guide
        # needs CDN scripts, and identity/OCR routes require separate review.
        policy=(ROOT/"commercial/guide-build/csp.txt").read_text().strip()
        if not policy or "\n" in policy or "\r" in policy:
            raise RuntimeError("Invalid compiled guide policy")
        with (dest/"_headers").open("a",encoding="utf-8") as headers:
            for route in ("/field-guide-full.html","/field-guide-full"):
                headers.write("\n"+route+"\n  Content-Security-Policy-Report-Only: "+policy+"\n")
    (dest/".nojekyll").touch()
    return dest
if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--compiled-guide",type=Path,help="Path to exact reviewed compiled candidate")
    args=parser.parse_args()
    print("Preview built:",build(args.compiled_guide))
