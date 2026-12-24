"""Run with Python 3 and PyYAML. Validate the actual Pages job before release."""
from pathlib import Path
import yaml

workflow = yaml.load(Path(".github/workflows/static.yml").read_text(), Loader=yaml.BaseLoader)
assert set(workflow["on"]) == {"workflow_dispatch"}
assert list(workflow["jobs"]) == ["deploy"]
job = workflow["jobs"]["deploy"]
assert job["if"] == "github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'"
assert job["environment"]["name"] == "github-pages"
uploads = [s for s in job["steps"] if s.get("uses", "").startswith("actions/upload-pages-artifact@")]
assert len(uploads) == 1 and uploads[0]["with"]["path"] == "./dist"
print("Pages dispatch only, main only, protected environment and dist only")
