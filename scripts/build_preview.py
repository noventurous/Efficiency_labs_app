"""Build an explicitly allowlisted preview; never copy the repository wholesale."""
import shutil
import argparse
import subprocess
import hashlib
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
FAVICON=("favicon.ico","favicon.svg","favicon-16x16.png","favicon-32x32.png","apple-touch-icon.png")
PUBLIC=(
 "_headers",
 *FAVICON,
 "index.html","customer.html","customer.js","customer.css","gap-risks.js","site-navigation.css","studio.css","assurance.html","assurance.js","engine.js","field-guide.html",
 "field-guide-full.html","learn-cheatsheets.html","learn-cheatsheets.css","learn-cheatsheets.js",
 "learning-templates/a01.csv","learning-templates/a02.csv","learning-templates/a03.csv","learning-templates/a04.csv","learning-templates/a05.csv","learning-templates/a06.csv","learning-templates/o01.csv","learning-templates/o02.csv","learning-templates/o03.csv","learning-templates/o04.csv",
 "methodology.html","policies.html","portfolio.html","readiness.html",
 "demo.css","readiness.css","demo.html","sample-report.html","success.html","tier-1.html",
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
MEDIA_EXTRA=(
 "auditpilot/vendor/LICENSE",
 "auditpilot/vendor/jspdf.umd.min.js",
 "auditpilot/vendor/ocr/core/tesseract-core-lstm.wasm",
 "auditpilot/vendor/ocr/core/tesseract-core-lstm.wasm.js",
 "auditpilot/vendor/ocr/core/tesseract-core-simd-lstm.wasm",
 "auditpilot/vendor/ocr/core/tesseract-core-simd-lstm.wasm.js",
 "auditpilot/vendor/ocr/core/tesseract-core-simd.wasm",
 "auditpilot/vendor/ocr/core/tesseract-core-simd.wasm.js",
 "auditpilot/vendor/ocr/core/tesseract-core.wasm",
 "auditpilot/vendor/ocr/core/tesseract-core.wasm.js",
 "auditpilot/vendor/ocr/lang/eng.traineddata.gz",
 "auditpilot/vendor/ocr/licenses/@tesseract.js-data_eng-metadata.json",
 "auditpilot/vendor/ocr/licenses/tesseract.js-LICENSE.md",
 "auditpilot/vendor/ocr/licenses/tesseract.js-core-LICENSE",
 "auditpilot/vendor/ocr/licenses/tesseract.js-core-metadata.json",
 "auditpilot/vendor/ocr/licenses/tesseract.js-metadata.json",
 "auditpilot/vendor/ocr/ocr-module.js",
 "auditpilot/vendor/ocr/tesseract.esm.min.js",
 "auditpilot/vendor/ocr/tesseract.min.js.LICENSE.txt",
 "auditpilot/vendor/ocr/worker.min.js",
 "auditpilot/vendor/ocr/worker.min.js.LICENSE.txt",
 "auditpilot/vendor/pdf-module.js",
 "auditpilot/vendor/THIRD_PARTY_NOTICE.txt",
)
MEDIA_NOTICE="auditpilot/vendor/THIRD_PARTY_NOTICE.txt"
def verified_notice(directory):
    notice=directory/"THIRD_PARTY_NOTICE.txt"
    manifest=directory/"notice-sources.json"
    if any(p.is_symlink() or not p.is_file() for p in (notice,manifest)):
        raise RuntimeError("Missing or linked media attribution")
    expected=json.loads(manifest.read_text())["noticeSha256"]
    data=notice.read_bytes()
    if hashlib.sha256(data).hexdigest()!=expected:
        raise RuntimeError("Media attribution hash mismatch")
    return data

def verified_media(candidate):
    candidate=Path(candidate)
    if candidate.is_symlink() or not candidate.is_dir():
        raise RuntimeError("Invalid local media directory")
    candidate=candidate.resolve()
    approved=json.loads((ROOT/"commercial/auditpilot-build/approved-evidence.json").read_text())
    expected={"config.js"}|{x.removeprefix("auditpilot/") for x in MEDIA_EXTRA if x!=MEDIA_NOTICE}
    if {x["path"] for x in approved["files"]}!=expected or len(approved["files"])!=len(expected):
        raise RuntimeError("Unexpected local media manifest")
    actual={str(p.relative_to(candidate)) for p in candidate.rglob("*") if p.is_file()}
    if actual!=expected or any(p.is_symlink() for p in candidate.rglob("*")):
        raise RuntimeError("Unexpected local media contents")
    for item in approved["files"]:
        source=candidate/item["path"]
        if not source.is_file() or not source.resolve().is_relative_to(candidate) or source.stat().st_size>25*1024*1024:
            raise RuntimeError("Invalid local media asset: "+item["path"])
        if hashlib.sha256(source.read_bytes()).hexdigest()!=item["sha256"]:
            raise RuntimeError("Local media asset hash mismatch: "+item["path"])
    original=(ROOT/"auditpilot/config.js").read_text()
    replacements={
        "'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/+esm'":"'./vendor/pdf-module.js'",
        "'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js'":"'./vendor/ocr/ocr-module.js'",
    }
    for old,new in replacements.items():
        if original.count(old)!=1: raise RuntimeError("Media config source drift")
        original=original.replace(old,new)
    if original!=(candidate/"config.js").read_text():
        raise RuntimeError("Local media config does not match current source")
    return candidate
def static_guide():
    # Keep the reviewed compiler input byte-identical. Never serve its Play CDN script.
    directory=ROOT/"commercial/guide-build"
    evidence=json.loads((directory/"approved-evidence.json").read_text())
    source=ROOT/"field-guide-full.html"
    css=directory/"preview-guide.css"
    if source.is_symlink() or css.is_symlink():
        raise RuntimeError("Unexpected preview guide symlink")
    html=source.read_bytes()
    style=css.read_bytes()
    expected=next(x["sha256"] for x in evidence["files"] if x["path"]=="field-guide.css")
    if hashlib.sha256(html).hexdigest()!=evidence["sourceSha256"] or hashlib.sha256(style).hexdigest()!=expected:
        raise RuntimeError("Preview guide source or styles changed")
    tag=b'<script src="https://cdn.tailwindcss.com"></script>'
    if html.count(tag)!=1:
        raise RuntimeError("Unexpected guide stylesheet configuration")
    return html.replace(tag,b'<link rel="stylesheet" href="field-guide.css">'),style

def build(compiled_guide=None,local_media=None):
    # Validate before touching existing dist; no unreviewed fallback in compiled mode.
    candidate=verified_guide(compiled_guide) if compiled_guide is not None else None
    media=verified_media(local_media) if local_media is not None else None
    notice=verified_notice(ROOT/"commercial/auditpilot-build") if media else None
    fallback=None if candidate else static_guide()
    if candidate:
        demo=json.loads(subprocess.check_output(["node",ROOT/"commercial/guide-build/compile-demo.mjs"]))
    dest=ROOT/"dist"
    if media and (media==dest.resolve() or media.is_relative_to(dest.resolve())):
        raise RuntimeError("Copy verified media outside dist before assembly")
    if dest.is_symlink(): raise RuntimeError("Refusing symlinked output directory")
    if dest.exists(): shutil.rmtree(dest)
    for name in PUBLIC+(COMPILED_EXTRA if candidate else ())+(MEDIA_EXTRA if media else ()):
        if candidate and name=="demo.html":
            (dest/name).write_text(demo["html"])
            (dest/"demo-app.js").write_text(demo["js"])
            continue
        if fallback and name=="field-guide-full.html":
            (dest/name).write_bytes(fallback[0])
            (dest/"field-guide.css").write_bytes(fallback[1])
            continue
        if media and name==MEDIA_NOTICE:
            target=dest/name
            target.parent.mkdir(parents=True,exist_ok=True)
            target.write_bytes(notice)
            continue
        elif media and (name=="auditpilot/config.js" or name in MEDIA_EXTRA):
            base=media
            source=media/name.removeprefix("auditpilot/")
        elif candidate and (name=="field-guide-full.html" or name in COMPILED_EXTRA):
            base=candidate
            source=candidate/name
        else:
            base=ROOT
            source=ROOT/name
        if not source.is_file() or source.is_symlink() or not source.resolve().is_relative_to(base):
            raise RuntimeError("Invalid or missing public asset: "+name)
        target=dest/name
        target.parent.mkdir(parents=True,exist_ok=True)
        if media and name=="auditpilot/index.html":
            page=source.read_text()
            anchor='<nav aria-label="Footer navigation">'
            if page.count(anchor)!=1:
                raise RuntimeError("Missing unique AuditPilot footer navigation")
            link='<a href="vendor/THIRD_PARTY_NOTICE.txt">Third-party notices</a>'
            target.write_text(page.replace(anchor,anchor+link))
        else:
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
    if media:
        policy=(ROOT/"commercial/auditpilot-build/csp.txt").read_text().strip()
        if not policy or "\n" in policy or "\r" in policy:
            raise RuntimeError("Invalid local media policy")
        with (dest/"_headers").open("a",encoding="utf-8") as headers:
            for route in ("/auditpilot/","/auditpilot","/auditpilot/index.html","/auditpilot/vendor/ocr/worker.min.js"):
                headers.write("\n"+route+"\n  Content-Security-Policy-Report-Only: "+policy+"\n")
    (dest/".nojekyll").touch()
    return dest

def standalone_auditpilot(dist,output):
    """Stage the free preview for its existing subdomain, without publishing."""
    files=[name for name in PUBLIC+MEDIA_EXTRA if name.startswith("auditpilot/")]
    files.append("site-navigation.css")
    files.extend(FAVICON)
    for name in files:
        path=dist/name
        if not path.is_file() or path.is_symlink() or not path.resolve().is_relative_to(dist.resolve()):
            raise RuntimeError("Missing or unsafe AuditPilot resource: "+name)
    page=(dist/"auditpilot/index.html").read_text()
    app=(dist/"auditpilot/app.js").read_text()
    config=(dist/"auditpilot/config.js").read_text()
    if "vendor/THIRD_PARTY_NOTICE.txt" not in page or "https://cdn." in config:
        raise RuntimeError("Standalone AuditPilot requires the reviewed local media and notices")
    if any(part in page+app+config for part in ("buy.stripe.com","data-checkout","checkout.stripe.com","data-billing")):
        raise RuntimeError("Unexpected AuditPilot purchase path")
    page=page.replace('href="../site-navigation.css"','href="site-navigation.css"')
    page=page.replace('href="../','href="https://efficiencylabs.ca/')
    if "../" in page:
        raise RuntimeError("Unresolved standalone asset")
    # Preserve baseline headers and scope the reviewed media policy to this site.
    headers=(ROOT/"_headers").read_text().split("\n/customer.html\n",1)[0]
    policy=(ROOT/"commercial/auditpilot-build/csp.txt").read_text().strip()
    if not headers.startswith("/*\n") or not policy or "\n" in policy or "\r" in policy:
        raise RuntimeError("Invalid standalone headers")
    target=Path(output)
    if target.resolve().is_relative_to(ROOT.resolve()):
        raise RuntimeError("Choose a new private output directory outside the checkout")
    target.mkdir(mode=0o700,exist_ok=False)
    for name in files:
        dest=target/name.removeprefix("auditpilot/")
        dest.parent.mkdir(parents=True,exist_ok=True)
        if name=="auditpilot/index.html":
            dest.write_text(page)
        else:
            shutil.copyfile(dist/name,dest)
    (target/"_headers").write_text(headers+"\n  Content-Security-Policy-Report-Only: "+policy+"\n")
    return target

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--compiled-guide",type=Path,help="Path to exact reviewed compiled candidate")
    parser.add_argument("--local-media",type=Path,help="Path outside dist containing only reviewed AuditPilot config.js and vendor files")
    parser.add_argument("--standalone-auditpilot",type=Path,help="Also prepare a private static copy for the existing AuditPilot hostname")
    args=parser.parse_args()
    if args.standalone_auditpilot and not args.local_media:
        parser.error("--standalone-auditpilot requires --local-media")
    dist=build(args.compiled_guide,args.local_media)
    print("Preview built:",dist)
    if args.standalone_auditpilot:
        print("Standalone preview built:",standalone_auditpilot(dist,args.standalone_auditpilot))
