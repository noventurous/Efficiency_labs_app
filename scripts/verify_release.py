"""Verify an unextracted Actions ZIP against the checkout and locally tested dist."""
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import stat
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.policy = False

    def handle_starttag(self, tag, attrs):
        if tag == "a" and dict(attrs).get("href") == "policies.html":
            self.policy = True


def verify(archive, dist, commit):
    require(re.fullmatch("[0-9a-f]{40}", commit), "Invalid checkout SHA")
    require(dist.is_dir() and not dist.is_symlink(), "Missing trusted build")
    expected = {}
    for path in dist.rglob("*"):
        require(not path.is_symlink(), "Symlink in local build")
        if path.is_file():
            expected[path.relative_to(dist).as_posix()] = digest(path.read_bytes())
    require("policies.html" in expected, "Missing policies")
    for page in ("index.html", "customer.html"):
        links = Links()
        links.feed((dist / page).read_text())
        require(links.policy, f"Missing policy link in {page}")
    for page in dist.rglob("*.html"):
        require("cdn.tailwindcss.com" not in page.read_text(), "Unexpected Play CDN script")
    guide = (dist / "field-guide-full.html").read_text()
    require("cdn.tailwindcss.com" not in guide and "field-guide.css" in expected,
            "Compiled guide required")
    media = json.loads((ROOT / "commercial/auditpilot-build/approved-evidence.json").read_text())
    for item in media["files"]:
        require(expected.get("auditpilot/" + item["path"]) == item["sha256"],
                "Unreviewed media or license bytes")
    with ZipFile(archive) as z:
        names = {"dist/" + path for path in expected}
        names.update(("release-manifest.json", "combined-network.json"))
        require(len(z.infolist()) == len(names) and set(z.namelist()) == names,
                "Duplicate, unexpected or missing archive entry")
        for info in z.infolist():
            require(not stat.S_ISLNK(info.external_attr >> 16), "Archive symlink")
            require(info.file_size <= 25 * 1024 * 1024, "Oversized file")
        manifest = json.loads(z.read("release-manifest.json"))
        require(manifest["commit"] == commit, "Wrong checkout")
        inventory = [{"path": k, "sha256": expected[k]} for k in sorted(expected)]
        require(manifest["files"] == inventory, "Manifest differs from local build")
        for path, sha in expected.items():
            require(digest(z.read("dist/" + path)) == sha, f"Archive mismatch for {path}")
    return len(expected)


if __name__ == "__main__":
    count = verify(Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3])
    print(f"Verified {count} files for {sys.argv[3]}")
