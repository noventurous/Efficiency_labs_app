#!/usr/bin/env bash
# One owner-run procedure to install private production Stripe values.
# Values are entered at hidden prompts and piped to Wrangler. Nothing is echoed,
# written to disk or kept in the environment after each installation.
set -euo pipefail

CONFIG=${1:-}
if [ -z "$CONFIG" ] || [ ! -f "$CONFIG" ] || [ -L "$CONFIG" ]; then
  echo "Usage: bash scripts/install_production_stripe_secrets.sh <private-production-wrangler-config>"
  exit 1
fi

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
WRANGLER="$ROOT/node_modules/.bin/wrangler"
unset CLOUDFLARE_API_TOKEN || true

install() {
  local name=$1 label=$2 pattern=$3 value
  IFS= read -rs -p "$label (hidden): " value; echo
  if [ -z "$value" ]; then
    echo "No value entered for $name; stop."
    exit 1
  fi
  if ! printf '%s' "$value" | grep -Eq "$pattern"; then
    unset value
    echo "The value for $name has an unexpected format; stop."
    exit 1
  fi
  printf '%s' "$value" | "$WRANGLER" secret put "$name" --config "$CONFIG" >/dev/null
  unset value
  echo "Installed $name."
}

install STRIPE_LIVE_SECRET_KEY 'Live Stripe restricted key' '^(rk|sk)_live_[A-Za-z0-9_]{5,200}$'
install STRIPE_LIVE_PORTAL_CONFIGURATION 'Existing billing portal configuration ID' '^bpc_[A-Za-z0-9_]{5,200}$'
install STRIPE_LIVE_COHORT 'Approved pilot cohort subjects' '^user_[A-Za-z0-9_-]+(,user_[A-Za-z0-9_-]+)*$'
install APPROVED_PILOT_SELLER 'Approved seller JSON' '^\{.*\}$'

echo 'Private values installed. Sales remain disabled until final authorization.'
