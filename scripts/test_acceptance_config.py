from base64 import b64encode
from copy import deepcopy
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from check_acceptance_config import validate

AUD = "a" * 64
BASE = {
    "name": "efficiency-labs-acceptance",
    "main": "commercial/acceptance-worker.mjs",
    "compatibility_date": "2026-12-06",
    "workers_dev": False,
    "preview_urls": False,
    "routes": [],
    "observability": {"enabled": False},
    "assets": {"directory": "./dist", "binding": "ASSETS", "run_worker_first": True},
    "vars": {
        "DEPLOYMENT_MODE": "staging",
        "ACCOUNTS_ENABLED": "false",
        "OPERATIONS_ENABLED": "false",
        "APP_ORIGIN": "https://efficiency-labs-acceptance.fixture.workers.dev",
        "ACCEPTANCE_ACCESS_ISSUER": "https://fixture.cloudflareaccess.com",
        "AUTH_ISSUER": "https://fixture.clerk.accounts.dev",
        "CLERK_PUBLISHABLE_KEY": "pk_test_" + b64encode(b"fixture.clerk.accounts.dev$").decode(),
    },
    "d1_databases": [{
        "binding": "ACCEPTANCE_DB",
        "database_name": "efficiency-labs-acceptance",
        "database_id": "00000000-0000-4000-8000-000000000000",
        "migrations_dir": "commercial/migrations",
    }],
    "ratelimits": [
        {"name": "ACCOUNT_READ_LIMIT", "namespace_id": "1001", "simple": {"limit": 120, "period": 60}},
        {"name": "ACCOUNT_WRITE_LIMIT", "namespace_id": "1002", "simple": {"limit": 30, "period": 60}},
    ],
}


def failures(config=None, **options):
    data = BASE if config is None else config
    return [label for ok, label in validate(data, **options) if not ok]


def changed(mutate):
    data = deepcopy(BASE)
    mutate(data)
    return data


def fails_with(config, fragment, **options):
    failed = failures(config, **options)
    assert any(fragment in label for label in failed), (fragment, failed)


assert failures() == [], failures()
deployment = changed(lambda d: (d.update(workers_dev=True), d["vars"].update(ACCEPTANCE_ACCESS_AUDIENCE=AUD)))
assert failures(deployment, deployment=True) == [], failures(deployment, deployment=True)
fails_with(deployment, "workers.dev", deployment=False)
fails_with(BASE, "workers.dev", deployment=True)
fails_with(BASE, "Access audience", deployment=True)
fails_with(changed(lambda d: d.update(preview_urls=True)), "preview URLs")
fails_with(changed(lambda d: d.update(routes=[{"pattern": "efficiencylabs.ca/*", "zone_name": "efficiencylabs.ca"}])), "routes")
fails_with(changed(lambda d: d["d1_databases"][0].update(binding="DB")), "ACCEPTANCE_DB")
fails_with(changed(lambda d: d["d1_databases"][0].update(database_name="efficiency-labs-staging")), "acceptance database")
fails_with(changed(lambda d: d["d1_databases"].append(dict(d["d1_databases"][0]))), "ACCEPTANCE_DB")
fails_with(changed(lambda d: d["vars"].update(STRIPE_LIVE_SECRET_KEY="fixture")), "payment, live, secret")
fails_with(changed(lambda d: d.update(kv_namespaces=[{"binding": "CACHE", "id": "fixture"}])), "bindings or settings")
fails_with(changed(lambda d: d.update(observability={"enabled": True})), "observability")
fails_with(changed(lambda d: d["vars"].update(APP_ORIGIN="https://efficiencylabs.ca")), "APP_ORIGIN")
fails_with(changed(lambda d: d["vars"].update(ACCEPTANCE_ACCESS_ISSUER="https://fixture.example.com")), "team issuer")
fails_with(changed(lambda d: d["vars"].update(ACCEPTANCE_ACCESS_AUDIENCE="not-an-aud")), "64-hex")
fails_with(changed(lambda d: d["vars"].update(CLERK_PUBLISHABLE_KEY="pk_test_" + b64encode(b"other.clerk.accounts.dev$").decode())), "Clerk")
fails_with(changed(lambda d: d["vars"].update(ACCOUNTS_ENABLED="true")), "accounts and operations")
fixture = changed(lambda d: (d["vars"].update(ACCOUNTS_ENABLED="true", OPERATIONS_ENABLED="true", OPERATOR_SUBJECT="user_fixture", ACCEPTANCE_ACCESS_AUDIENCE=AUD)))
fails_with(fixture, "accounts and operations", fixtures=False)
fails_with(changed(lambda d: d["vars"].update(ACCOUNTS_ENABLED="true", ACCEPTANCE_ACCESS_AUDIENCE=AUD)), "fixture session", fixtures=True)
assert failures(fixture, fixtures=True) == [], failures(fixture, fixtures=True)
fails_with(changed(lambda d: d["ratelimits"].pop()), "rate limits")
fails_with([], "JSON object")
print("Acceptance configuration checks passed: baseline, deployment and fixture states with rejection cases.")
