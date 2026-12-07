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
print("Static preview allowlist and disabled-checkout configuration checks passed.")
