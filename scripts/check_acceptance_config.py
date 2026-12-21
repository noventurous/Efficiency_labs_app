"""Check a private acceptance Worker configuration without printing any value.

The safe baseline is checked by default. A deployment or fixture state must be
requested explicitly; it is never inferred from the file. Only fixed check
labels are printed, never configuration values, identifiers or credentials.
"""
import argparse
import base64
import json
import re
from pathlib import Path

ORIGIN = re.compile(r"^https://efficiency-labs-acceptance\.[a-z0-9-]+\.workers\.dev$")
TEAM = re.compile(r"^https://[a-z0-9-]+\.cloudflareaccess\.com$")
CLERK = re.compile(r"^https://[a-z0-9-]+\.clerk\.accounts\.dev$")
AUDIENCE = re.compile(r"^[a-f0-9]{64}$")
UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
OPERATOR = re.compile(r"^user_[A-Za-z0-9_-]{1,180}$")
FORBIDDEN_VAR = re.compile(r"(STRIPE|LIVE|SECRET|TOKEN|PASSWORD|WEBHOOK|RETENTION|PRIVATE|API_KEY|ENCRYPTION)", re.I)
ALLOWED_KEYS = {
    "name", "main", "compatibility_date", "workers_dev", "preview_urls", "routes",
    "observability", "assets", "vars", "d1_databases", "ratelimits",
}
ALLOWED_VARS = {
    "DEPLOYMENT_MODE", "ACCOUNTS_ENABLED", "OPERATIONS_ENABLED", "APP_ORIGIN",
    "ACCEPTANCE_ACCESS_ISSUER", "ACCEPTANCE_ACCESS_AUDIENCE", "AUTH_ISSUER",
    "CLERK_PUBLISHABLE_KEY", "CLERK_JS_INTEGRITY", "CLERK_UI_INTEGRITY", "OPERATOR_SUBJECT",
}


def clerk_matches(key, issuer):
    if not isinstance(key, str) or not key.startswith("pk_test_") or not isinstance(issuer, str):
        return False
    try:
        raw = key[len("pk_test_"):]
        host = base64.b64decode(raw + "=" * (-len(raw) % 4)).decode()
        return host.removesuffix("$") == issuer.removeprefix("https://")
    except Exception:
        return False


def validate(data, deployment=False, fixtures=False):
    """Yield (ok, fixed label) pairs; labels never contain configured values."""
    if not isinstance(data, dict):
        yield False, "configuration is a JSON object"
        return
    yield True, "configuration is a JSON object"
    yield data.get("name") == "efficiency-labs-acceptance" and data.get("main") == "commercial/acceptance-worker.mjs", "Worker name and entry point"
    yield (data.get("workers_dev") is True) if deployment else (data.get("workers_dev") is False), (
        "workers.dev enabled only for an authorized deployment" if deployment else "workers.dev disabled for the safe baseline")
    yield data.get("preview_urls") is False, "preview URLs disabled"
    yield data.get("routes") == [], "no routes or custom domains"
    yield set(data) <= ALLOWED_KEYS, "no bindings or settings outside assets, D1 and rate limits"
    yield (data.get("observability") or {}).get("enabled") is False, "observability disabled"
    assets = data.get("assets") or {}
    yield assets.get("directory") == "./dist" and assets.get("binding") == "ASSETS" and assets.get("run_worker_first") is True, "tested dist served worker-first through ASSETS"
    databases = data.get("d1_databases") or []
    yield len(databases) == 1 and databases[0].get("binding") == "ACCEPTANCE_DB", "exactly one D1 binding named ACCEPTANCE_DB"
    yield len(databases) == 1 and databases[0].get("database_name") == "efficiency-labs-acceptance" and bool(UUID.fullmatch(str(databases[0].get("database_id")))), "D1 target is the acceptance database"
    limits = data.get("ratelimits") or []
    names = {item.get("name") for item in limits}
    yield len(limits) == 2 and names == {"ACCOUNT_READ_LIMIT", "ACCOUNT_WRITE_LIMIT"} and all(
        isinstance((item.get("simple") or {}).get("limit"), int) and item["simple"]["limit"] > 0
        and isinstance(item["simple"].get("period"), int) and item["simple"]["period"] > 0 for item in limits), "distinct read and write rate limits"
    variables = data.get("vars") or {}
    yield isinstance(variables, dict) and set(variables) <= ALLOWED_VARS, "only acceptance variables are configured"
    yield not any(FORBIDDEN_VAR.search(name) for name in variables), "no payment, live, secret or retention variables"
    yield variables.get("DEPLOYMENT_MODE") == "staging", "staging deployment mode"
    origin = variables.get("APP_ORIGIN")
    yield (bool(ORIGIN.fullmatch(origin)) if origin is not None else not deployment), "APP_ORIGIN is the exact acceptance hostname"
    issuer = variables.get("ACCEPTANCE_ACCESS_ISSUER")
    yield (bool(TEAM.fullmatch(issuer)) if issuer is not None else not deployment), "team issuer is an HTTPS cloudflareaccess origin"
    audience = variables.get("ACCEPTANCE_ACCESS_AUDIENCE")
    if audience is not None:
        yield bool(AUDIENCE.fullmatch(audience)), "Access audience is a 64-hex tag"
    elif deployment:
        yield False, "Access audience is configured for deployment"
    accounts = variables.get("ACCOUNTS_ENABLED") == "true"
    operations = variables.get("OPERATIONS_ENABLED") == "true"
    auth_issuer, clerk_key = variables.get("AUTH_ISSUER"), variables.get("CLERK_PUBLISHABLE_KEY")
    identity_needed = accounts or deployment
    if identity_needed or auth_issuer is not None or clerk_key is not None:
        yield bool(CLERK.fullmatch(auth_issuer)) and clerk_matches(clerk_key, auth_issuer), "development Clerk issuer and matching publishable key"
    yield (not accounts and not operations) or fixtures, "accounts and operations disabled outside an approved fixture session"
    if fixtures:
        yield AUDIENCE.fullmatch(str(audience)) is not None and bool(CLERK.fullmatch(auth_issuer)) and clerk_matches(clerk_key, auth_issuer) and bool(OPERATOR.fullmatch(str(variables.get("OPERATOR_SUBJECT")))), "fixture session has its audience, identity and operator"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("config", nargs="?", default="wrangler.acceptance.json")
    parser.add_argument("--deployment", action="store_true", help="require a deployment-ready configuration")
    parser.add_argument("--fixtures", action="store_true", help="allow an approved fixture session")
    args = parser.parse_args()
    try:
        data = json.loads(Path(args.config).read_text())
    except Exception as error:
        print("FAIL configuration readable (" + type(error).__name__ + ")")
        return 1
    results = list(validate(data, args.deployment, args.fixtures))
    for ok, label in results:
        print(("PASS " if ok else "FAIL ") + label)
    failed = sum(not ok for ok, _ in results)
    print(("OK " if not failed else "FAILED ") + f"{len(results) - failed} of {len(results)} checks")
    return 0 if not failed else 1


if __name__ == "__main__":
    raise SystemExit(main())
