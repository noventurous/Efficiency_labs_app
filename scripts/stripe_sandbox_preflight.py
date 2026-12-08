#!/usr/bin/env python3
"""Read-only Stripe sandbox/catalog validation. No credentials are saved or printed."""
import argparse
import getpass
import json
import re
import sys
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

def validate_id(value, prefix):
    if not isinstance(value, str) or not re.fullmatch(prefix + r"[A-Za-z0-9_]{1,180}", value):
        raise ValueError("Invalid " + prefix + " identifier")
    return value

def validate_catalog(price, product, price_id, product_id):
    if not (price.get("id") == price_id and price.get("product") == product_id
            and price.get("livemode") is False and price.get("active") is True
            and price.get("type") == "one_time" and price.get("currency") == "cad"
            and price.get("unit_amount") == 14900):
        raise ValueError("Price must be active, test-mode, CA$149.00 one-time, and linked to the supplied product.")
    if not (product.get("id") == product_id and product.get("livemode") is False
            and product.get("active") is True):
        raise ValueError("Product must be active and in test mode.")
    return True

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--price", required=True)
    parser.add_argument("--product", required=True)
    args = parser.parse_args()
    try:
        price_id = validate_id(args.price, "price_")
        product_id = validate_id(args.product, "prod_")
        if not sys.stdin.isatty():
            raise ValueError("Run from an interactive terminal; do not pipe a secret.")
        key = getpass.getpass("Stripe sandbox secret key (hidden; never saved): ").strip()
        validate_id(key, "sk_test_")
        def retrieve(path):
            request = Request("https://api.stripe.com/v1/" + path, headers={
                "Authorization": "Bearer " + key,
                "Stripe-Version": "2025-09-30.clover",
            }, method="GET")
            # Fixed API origin; refuse redirects to avoid forwarding credentials.
            from urllib.request import build_opener, HTTPRedirectHandler
            class NoRedirect(HTTPRedirectHandler):
                def redirect_request(self, req, fp, code, msg, headers, newurl):
                    return None
            with build_opener(NoRedirect()).open(request, timeout=15) as response:
                return json.loads(response.read(1024 * 1024))
        validate_catalog(retrieve("prices/" + price_id), retrieve("products/" + product_id), price_id, product_id)
        print("PASS: test-mode product and CA$149 one-time price verified; no Stripe resources changed.")
    except (ValueError, HTTPError, URLError, TimeoutError, OSError) as exc:
        if isinstance(exc, HTTPError):
            print("FAIL: Stripe API returned HTTP " + str(exc.code) + ". Check sandbox access.", file=sys.stderr)
        elif isinstance(exc, ValueError):
            print("FAIL: " + str(exc) if type(exc) is ValueError else "FAIL: invalid API response.", file=sys.stderr)
        else:
            print("FAIL: network or terminal error.", file=sys.stderr)
        return 1
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
