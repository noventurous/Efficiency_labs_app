# Local baseline, 2026-12-17

Head 4e388389dbcf1248b7f1a2c27871818770ceace1. Node 22.23.4, npm 12.2.3, Python 3.14.4, Wrangler 4.171.0, Playwright 1.51.1 and Chromium 134.0.6998.35. Ubuntu 26.04 required PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=ubuntu24.04-x64 for browser installation.

53 recorded commands passed, zero failed after setup. This includes builds and tool checks. Five additional node --check invocations passed. Engine reported 12 assertions, rules 27, Stripe preflight two tests. All five baseline browser suites passed. Local D1 had nine migrations, five products, none enabled. Four npm audits reported zero known vulnerabilities. No customer or live-provider acceptance.

GitHub head runs passed for browser dependencies 49865937303, guide 49865937082, Studio 49865937123, runtime 49865937137 and combined release 49865937070. Cloudflare checks failed separately. Preserve the earlier owner baseline e9e2b0e9423dd2f73e630016443e916b55f23896.

## Test invocation record

These are the original shell test commands grouped by phase, with temporary paths parameterized. Use a clean disposable copy with installed dependencies, unused port 8787 and no existing Wrangler state. The candidate phase used a separate git archive of HEAD with dependency directories linked from the checkout. Do not run on customer databases.

```bash
export CI=true WRANGLER_SEND_METRICS=false
r=$PWD; t=$(mktemp -d); echo "$t"
run(){ name=$1; shift; timeout 150 "$@" >"$t/$name.log" 2>&1; rc=$?; echo "$name $rc" | tee -a "$t/results"; }
run chromium env PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=ubuntu24.04-x64 node_modules/.bin/playwright install chromium &
dl=$!
for f in engine.js assurance.js customer.js commercial/worker.mjs commercial/test-api.mjs; do node --check "$f" || echo "syntax fail $f"; done
for f in engine.test.cjs auditpilot/test-rules.mjs commercial/test-{api,retention,live-pilot,stripe-signature,subscription-policy}.mjs; do run "$(basename "$f")" node --experimental-sqlite "$f"; done
for f in commercial/test_schema.py scripts/{test_stripe_sandbox_preflight,check_browser_dependencies,test_build_preview,build_preview}.py; do run "$(basename "$f")" python3 "$f"; done
w="$r/node_modules/.bin/wrangler"
"$w" d1 migrations apply --help | grep local
run migrations "$w" d1 migrations apply DB --local --config wrangler.local.json
run catalog "$w" d1 execute DB --local --config wrangler.local.json --command "SELECT COUNT(*) AS products,SUM(enabled) AS enabled FROM products; SELECT count(*) AS migrations FROM d1_migrations;" --json
worker(){ "$w" dev --local --config wrangler.local.json --ip 127.0.0.1 --port 8787 >"$t/$1-worker.log" 2>&1 & pid=$!; run "$1-http" python3 scripts/test_local_worker.py; kill "$pid" 2>/dev/null; wait "$pid" 2>/dev/null; }
worker base
wait "$dl"
run launch node -e "require('playwright').chromium.launch().then(async b=>{console.log(b.version());await b.close()})"
if grep -q '^launch 0' "$t/results"; then
for f in browser customer-browser auditpilot-browser guide-browser auditpilot-media; do run "$f" env AUDITPILOT_NETLOG="$t/base.json" node "$f.test.cjs"; done
run baseline-network python3 scripts/summarize_media_netlog.py "$t/base.json" "$t/base-summary.json"
fi
git --no-optional-locks status -sb
# Candidate phase in temporary archive
mkdir "$t/review" || exit
git archive HEAD | tar -xC "$t/review"
cd "$t/review" || exit
for d in . commercial commercial/guide-build commercial/auditpilot-build; do ln -s "$r/$d/node_modules" "$d/node_modules"; done
for d in commercial commercial/browser-audit; do npm install --prefix "$d" --package-lock-only --ignore-scripts --no-audit --no-fund; done
run inventory node commercial/browser-audit/inventory.mjs
for d in commercial commercial/browser-audit commercial/guide-build commercial/auditpilot-build; do run "audit-${d##*/}" npm audit --prefix "$d" --omit=dev --audit-level=high; done
run locks bash -c "sed -n '/^        python3/,$ p' .github/actions/reviewed-release-locks/action.yml | cut -c9- | bash"
run guide-build npm run build --prefix commercial/guide-build
run guide-alone env GUIDE_CANDIDATE=1 node guide-browser.test.cjs
export COMPILED_GUIDE_DIR=guide-candidate
run guide-preview python3 scripts/test_build_preview.py
run guide-dist env GUIDE_CANDIDATE=1 GUIDE_TEST_ROOT=dist node guide-browser.test.cjs
run guide-csp env GUIDE_CANDIDATE=1 GUIDE_TEST_ROOT=dist GUIDE_CSP_ENFORCE=1 node guide-browser.test.cjs
worker guide
unset COMPILED_GUIDE_DIR
media(){ run "$1-browser" env AUDITPILOT_LOCAL_PDF=1 AUDITPILOT_NETLOG="$t/$1.json" node auditpilot-media.test.cjs; run "$1-net" python3 scripts/summarize_media_netlog.py "$t/$1.json" "$t/$1-summary.json" "$2"; }
run preview-pdf python3 scripts/build_preview.py
run pdf-build node commercial/auditpilot-build/build.mjs
media pdf --local-pdf
run preview-ocr python3 scripts/build_preview.py
export AUDITPILOT_LOCAL_OCR=1
run ocr-build node commercial/auditpilot-build/build.mjs
media offline --offline-media
run evidence python3 -c 'import json,pathlib; p=pathlib.Path("commercial/auditpilot-build"); assert json.loads((p/"candidate-evidence.json").read_text())==json.loads((p/"approved-evidence.json").read_text())'
export LOCAL_MEDIA_DIR="$t/media"
mkdir "$LOCAL_MEDIA_DIR"
cp -r dist/auditpilot/{config.js,vendor} "$LOCAL_MEDIA_DIR/"
run media-preview python3 scripts/test_build_preview.py
media release --offline-media
worker media
export COMPILED_GUIDE_DIR=guide-candidate AUDITPILOT_CSP_ENFORCE=1
run combined-preview python3 scripts/test_build_preview.py
run combined-guide env GUIDE_CANDIDATE=1 GUIDE_TEST_ROOT=dist GUIDE_CSP_ENFORCE=1 node guide-browser.test.cjs
media combined --offline-media
worker combined
cd "$r"; git --no-optional-locks status -sb
```

## Captured exit codes

```
engine.test.cjs 0
test-rules.mjs 0
test-api.mjs 0
test-retention.mjs 0
test-live-pilot.mjs 0
test-stripe-signature.mjs 0
test-subscription-policy.mjs 0
test_schema.py 0
test_stripe_sandbox_preflight.py 0
check_browser_dependencies.py 0
test_build_preview.py 0
build_preview.py 0
chromium 0
migrations 0
catalog 0
base-http 0
launch 0
browser 0
customer-browser 0
auditpilot-browser 0
guide-browser 0
inventory 0
audit-commercial 0
audit-browser-audit 0
audit-guide-build 0
audit-auditpilot-build 0
locks 0
guide-build 0
auditpilot-media 0
baseline-network 0
guide-alone 0
guide-preview 0
guide-dist 0
guide-csp 0
guide-http 0
preview-pdf 0
pdf-build 0
pdf-browser 0
pdf-net 0
preview-ocr 0
ocr-build 0
offline-browser 0
offline-net 0
evidence 0
media-preview 0
release-browser 0
release-net 0
media-http 0
combined-preview 0
combined-guide 0
combined-browser 0
combined-net 0
combined-http 0
```
