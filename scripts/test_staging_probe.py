"""Exercise the staging workflow probe without reading secrets or opening sockets."""
from contextlib import redirect_stdout
from io import BytesIO, StringIO
import json
from pathlib import Path
from textwrap import dedent
import urllib.error
from unittest.mock import patch

workflow = (Path(__file__).resolve().parents[1] / ".github/workflows/staging-connectivity.yml").read_text()
block = dedent(workflow.split("python3 - <<'PY'\n", 1)[1].split("          PY", 1)[0])
scope = {}
exec(block.split("account = os.environ", 1)[0], scope)
url = "https://example.invalid/count"
assert scope["NoRedirect"]().redirect_request(None, None, 302, "", {}, url) is None


def check(body, expected, cloudflare=False, status=200, destination=url, headers=None, kind="other", error_body=b"private"):
    response = BytesIO(json.dumps(body).encode())
    response.status = status
    response.geturl = lambda: destination
    output = StringIO()
    with patch.object(scope["client"], "open") as request, redirect_stdout(output):
        if status == 403:
            request.side_effect = urllib.error.HTTPError(url, 403, "private", headers or {}, BytesIO(error_body))
        else:
            request.return_value = response
        assert scope["probe"]("fixture", url, "private", cloudflare) is expected
        assert request.call_count == 1
        assert request.call_args.args[0].get_method() == "GET"
        assert request.call_args.args[0].get_header("User-agent") == "EfficiencyLabs-Staging-Preflight/1.0"
    assert "private" not in output.getvalue()
    if status == 403:
        assert output.getvalue().strip() == "fixture: FAIL HTTP 403 response=" + kind


valid = {"object": "total_count", "total_count": 0}
check(valid, True)
for bad in [{}, {"error": "private"}, {"total_count": 1}, None,
            dict(valid, total_count=True), dict(valid, total_count=-1)]:
    check(bad, False)
check(valid, False, status=403)
for headers, kind in [
    ({"Content-Type": "application/json; private"}, "json"),
    ({"Content-Type": "TEXT/HTML"}, "html"),
    ({"Content-Type": "text/html", "cf-mitigated": "challenge"}, "challenge"),
    ({"Content-Type": "private", "cf-mitigated": "private"}, "other"),
]:
    check(valid, False, status=403, headers=headers, kind=kind)
check(valid, False, status=403, error_body=b"private Error 1010 User-Agent denied", kind="client-filter")
check(valid, False, status=403, error_body=b"private Error 1010")
check(valid, False, status=403, error_body=b"private user agent")
check(valid, False, destination="https://other.invalid/")
check({"success": True, "result": []}, True, cloudflare=True)
check({"success": True}, False, cloudflare=True)
check({"success": False, "result": []}, False, cloudflare=True)
print("Nineteen staging response cases and redirect rejection passed offline.")
