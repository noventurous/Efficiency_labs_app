#!/usr/bin/env python3
"""One-time recovery of the exact public AuditPilot browser source. No secrets or production writes."""
import hashlib, pathlib, re, subprocess
root = pathlib.Path("auditpilot")
origin = "https://patient-rice-ad16.elefficiencylabs.workers.dev/"
expected = {
    "robots.txt": "b057fadd2596fbc63d9566bb303db8e3d941a784bb2b0ef6e4684f175f9146b0",
    "config.js": "d8d73ee0a384bac0f7a7dd2e01e3f3b5e38aff3cdf5139e344f80bc52b33b903",
    "style.css": "5f5eb275ca80511ada5ae9e433396637c7fe0e0b64cab78983f9cf399de25308",
    "index.html": "12b15d554caf8ac219703ef055afa36f1fa5171948fef75f0de5d15257e5bdc0",
    "demo.js": "5ccf3e819b7472d3f4931e78203ea60ab6d26a01c95e692c8d2190de50d0cdd7",
    "app.js": "bb7ffd68022f039b8cfbbda3768f3ed773e712595122c59080802e8c674356a1",
    "assets/logo.svg": "aaa9b52bca198928f164523e31bae7722bde7b420395fc42a94f2551a9b8260e",
    "assets/hero.svg": "f1f05d1c09a56fc1eabea574969e5dcac6923a47d9cf9fed05c0d37f74dd294f",
}
source={}
for name, digest in expected.items():
    url = origin + ("" if name == "index.html" else name)
    data = subprocess.check_output(["curl","--fail","--silent","--show-error","--location","--proto","=https","--proto-redir","=https","--compressed","--max-time","35","--retry","2",url])
    actual=hashlib.sha256(data).hexdigest()
    if actual != digest:
        raise RuntimeError(f"{name}: hash mismatch {actual}; stop without importing")
    source[name]=data.decode("utf-8")
    print(f"Verified {name}: {actual}",flush=True)
def replace(s,a,b):
    if a not in s:
        raise RuntimeError("Expected source fragment not found: "+a[:80])
    return s.replace(a,b)
c=source["config.js"]
c=re.sub(r"(STRIPE_(?:PRO|FIRM)_(?:MONTHLY|YEARLY): )'[^']*'",r"\1''",c)
c=re.sub(r"(SITE_URL: )'[^']*'",r"\1''",c)
assert "buy.stripe.com/" not in c
source["config.js"]=c
a=source["app.js"]
a=replace(a,"function paid(){return read('auditpilot_pro',false)===true;}","function paid(){return false;}")
a=replace(a,"function gated(){return !paid()&&count()>3;}","function gated(){return false;}")
a=replace(a,"function quota(){const n=count();$('quota').textContent=paid()?'Pro demo access · payment not verified':Math.max(0,3-n)+' of 3 free audits remaining';}","function quota(){const n=count();$('quota').textContent='Open preview · '+n+' local reviews run';}")
a=replace(a,"PDF ingestion available on Pro — paste the totals manually below. Planned, not available in this demo.","PDF ingestion is not available. Enter totals manually below.")
a,n=re.subn(r"function paidReturn\(\)\{.*?\n\}", "function paidReturn(){const u=new URL(location.href);if(u.searchParams.has('paid')){u.searchParams.delete('paid');history.replaceState(null,'',u.pathname+u.search+u.hash);}}",a,flags=re.S)
assert n==1 and "write('auditpilot_pro'" not in a
source["app.js"]=a
h=source["index.html"]
for old,new in [
    ('href="/"','href="./"'),
    ('content="assets/og-image.png"','content="assets/hero.svg"'),
    ('property="og:url" content="/"','property="og:url" content="./"'),
    ('class="brand" href="#hero"><img src="assets/logo.svg" width="32"','class="brand" href="../index.html"><img src="assets/logo.svg" width="32"'),
    ('href="#trial">Start free trial','href="#demo">Open preview'),
    ('Your books fail an audit. Find out before the IRS does.','Review expense records before month-end close.'),
    ('Upload invoices and receipts. Get a compliance report in 60 seconds — missing fields, duplicate charges, policy violations, and an audit-ready PDF.','Review receipt entries for missing details, possible duplicates and policy flags. Export a dated findings report for human review.'),
    ('Review demo, not an IRS assessment.','Review preview, not a tax authority assessment.'),
    ('3 of 3 free audits remaining','Open preview'),
    ('Compliance score · heuristic, not certification','Review score · heuristic, not certification'),
    ('Three local audits to try. Paid plans require completed owner configuration.','Unlimited local reviews during this open preview. Paid plans are proposed and not available for purchase.'),
    ('3 audits total','Open preview'),
    ('Cancel anytime. No setup fees. Billing, cancellation and any money-back terms must be confirmed at checkout; no refund guarantee is currently published.','Proposed prices only. Purchase and billing are not activated.'),
    ('Paid checkout isn’t configured in this release. Try the demo or register your interest.','Paid checkout is disabled. Preview functionality is available without purchase.'),
    ('How do the three free audits work?','Is there a preview limit?'),
    ('This browser stores the audit count. The fourth report is blurred and exports are blocked. This is a demonstration limit, not secure billing enforcement; clearing browser storage resets it.','The current integration preview has no audit limit. Counts are stored locally for illustration.'),
    ('The paid URL flag requested for this demo sets local access only. It does not verify a charge or track subscription cancellation. Real paid access needs backend verification before launch.','No checkout is enabled in this integration preview. Paid access requires server-side payment verification and subscription management.'),
    ('Follow the Pro launch','Product availability'),
    ('Leave your email for product availability. Receipt data is never included in this form.','Optional local interest record only. No signup server is connected; use the contact email for a response.'),
    ('I agree to send my email for AuditPilot availability updates.','I agree to save this interest record in this browser only.'),
    ('>Register interest<','>Save local interest<'),
    ('The proposed Pro PDF-ingestion workflow must be delivered before it is sold; image OCR already works here.','PDF ingestion is not currently offered. Image OCR depends on external library availability and must be verified.'),
]:
    h=replace(h,old,new)
source["index.html"]=h
# Do not store the original unsanitized config or publish the original recovery archive.
for name,data in source.items():
    path=root/name
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(data,encoding="utf-8")
print("All eight verified source files imported; checkout and URL-based entitlements disabled.")
