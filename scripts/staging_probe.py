"""Read-only staging preflight. Only the protected CI job needs Cloudflare access."""
import argparse
import base64
import getpass
import hashlib
import json
import os
import re
import sys
import urllib.error
import urllib.request
import warnings


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


client = urllib.request.build_opener(NoRedirect)
# Pin the existing public staging issuer independently of the two GitHub keys.
staging_issuer_hash = "c16b395c80fcc7074297340ff02231e19d7acef58b914af873516e8cb05e4d54"


def signing_keys(url, token=None):
    headers = {'Accept':'application/json', 'User-Agent':'EfficiencyLabs-Staging-Preflight/1.0'}
    if token is not None:
        if url != 'https://api.clerk.com/v1/jwks':
            raise ValueError()
        headers['Authorization'] = 'Bearer ' + token
    req = urllib.request.Request(url, headers=headers)
    with client.open(req, timeout=20) as response:
        if response.status != 200 or response.geturl() != url:
            raise ValueError()
        keys = json.load(response)['keys']
    return {(k['kid'], k['n'], k['e']) for k in keys
            if k.get('kty') == 'RSA' and k.get('use', 'sig') == 'sig'
            and k.get('alg', 'RS256') == 'RS256'
            and all(isinstance(k.get(f), str) and k[f] for f in ('kid','n','e'))}


def pairing(public, secret):
    stage = 'development issuer'
    try:
        if not public.startswith('pk_test_') or not secret.startswith('sk_test_'):
            raise ValueError()
        raw = public[8:]
        host = base64.b64decode(raw + '=' * (-len(raw) % 4), validate=True).decode('ascii')
        if not re.fullmatch(r'[a-z0-9-]+[.]clerk[.]accounts[.]dev[$]', host):
            raise ValueError()
        issuer = 'https://' + host[:-1]
        if hashlib.sha256(issuer.encode()).hexdigest() != staging_issuer_hash:
            raise ValueError()
        stage = 'public signing keys'
        frontend = signing_keys(issuer + '/.well-known/jwks.json')
        if not frontend:
            raise ValueError()
        stage = 'backend signing keys'
        backend = signing_keys('https://api.clerk.com/v1/jwks', secret)
        if not backend:
            raise ValueError()
        stage = 'signing key overlap'
        if frontend.isdisjoint(backend):
            raise ValueError()
        print('Clerk development key pairing PASS')
        return True
    except urllib.error.HTTPError as e:
        print('Clerk ' + stage + ' FAIL HTTP ' + str(e.code))
        e.close()
    except Exception:
        print('Clerk ' + stage + ' FAIL')
    return False


def probe(label, url, token, cloudflare=False):
    try:
        req = urllib.request.Request(url, headers={'Authorization': 'Bearer '+token, 'Accept':'application/json', 'User-Agent':'EfficiencyLabs-Staging-Preflight/1.0'})
        with client.open(req, timeout=20) as response:
            if response.status != 200 or response.geturl() != url:
                raise ValueError()
            data = json.load(response)
        if cloudflare:
            ok = data.get('success') is True and isinstance(data.get('result'), list)
        else:
            ok = (data.get('object') == 'total_count' and
                  type(data.get('total_count')) is int and data['total_count'] >= 0)
        print(label + (': PASS' if ok else ': FAIL'))
        return ok
    except urllib.error.HTTPError as e:
        # Report only fixed categories. Never print headers or provider error bodies.
        headers = e.headers or {}
        mime = headers.get('Content-Type', '').partition(';')[0].strip().lower()
        kind = {'application/json':'json', 'text/html':'html'}.get(mime, 'other')
        if headers.get('cf-mitigated') == 'challenge':
            kind = 'challenge'
        elif e.code == 403 and not cloudflare:
            # A gateway can reject the HTTP client before Clerk authenticates it.
            try:
                body = e.read(4096).lower()
                if b'1010' in body and re.search(rb'user[- ]?agent', body):
                    kind = 'client-filter'
            except OSError:
                pass
        print(label + ': FAIL HTTP ' + str(e.code) + ' response=' + kind)
        e.close()
    except Exception:
        print(label + ': FAIL request or response')
    return False


def check_clerk(public, clerk):
    if not pairing(public, clerk):
        return False
    return probe('Clerk development user count', 'https://api.clerk.com/v1/users/count', clerk)


def local_clerk():
    # Do not fall back to echoed input, command-line keys, files or environment secrets.
    if not sys.stdin.isatty():
        print('Use a private interactive terminal.', file=sys.stderr)
        return False
    try:
        with warnings.catch_warnings():
            warnings.simplefilter('error', getpass.GetPassWarning)
            public = getpass.getpass('Clerk development publishable key (hidden): ').strip()
            clerk = getpass.getpass('Clerk development secret key (hidden): ').strip()
    except (getpass.GetPassWarning, EOFError, OSError, KeyboardInterrupt):
        print('Secure input unavailable or cancelled.', file=sys.stderr)
        return False
    return check_clerk(public, clerk)


def staging():
    account = os.environ.get('CF_ACCOUNT','')
    token = os.environ.get('CF_TOKEN','')
    clerk = os.environ.get('CLERK_KEY','')
    public = os.environ.get('CLERK_PUBLIC','')
    cf_ok = bool(re.fullmatch(r'[a-fA-F0-9]{32}',account) and token)
    clerk_ok = clerk.startswith('sk_test_') and public.startswith('pk_test_')
    print('Cloudflare credential format: ' + ('PASS' if cf_ok else 'FAIL'))
    print('Clerk development key format: ' + ('PASS' if clerk_ok else 'FAIL'))
    results = [cf_ok, clerk_ok]
    if cf_ok:
        base = 'https://api.cloudflare.com/client/v4/accounts/'+account
        results += [probe('Workers list',base+'/workers/scripts',token,True),probe('D1 list',base+'/d1/database',token,True)]
    if clerk_ok:
        results.append(check_clerk(public, clerk))
    return all(results)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--clerk-only', action='store_true', help='Check the existing development pair privately')
    mode.add_argument('--ci', action='store_true', help='Use the protected GitHub staging environment')
    args = parser.parse_args()
    ok = local_clerk() if args.clerk_only else staging()
    sys.exit(0 if ok else 1)
