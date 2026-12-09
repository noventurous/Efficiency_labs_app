"""Build an explicitly allowlisted preview; never copy the repository wholesale."""
import shutil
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
def build():
    dest=ROOT/"dist"
    if dest.is_symlink(): raise RuntimeError("Refusing symlinked output directory")
    if dest.exists(): shutil.rmtree(dest)
    for name in PUBLIC:
        source=ROOT/name
        if not source.is_file() or source.is_symlink() or not source.resolve().is_relative_to(ROOT):
            raise RuntimeError("Invalid or missing public asset: "+name)
        target=dest/name
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(source,target)
    (dest/".nojekyll").touch()
    return dest
if __name__=="__main__":
    print("Preview built:",build())
