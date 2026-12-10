"""Summarize Chromium NetLog from synthetic media tests; never publish raw logs."""
import argparse,json
from pathlib import Path
from urllib.parse import urlsplit
p=argparse.ArgumentParser()
p.add_argument("netlog",type=Path)
p.add_argument("report",type=Path)
p.add_argument("--local-pdf",action="store_true")
a=p.parse_args()
try:
    data=json.loads(a.netlog.read_text())
    types=data["constants"]["logEventTypes"]
    start=types["URL_REQUEST_START_JOB"]
    seen=set()
    for event in data["events"]:
        if event["type"]!=start: continue
        params=event.get("params",{})
        url=params.get("url")
        if not isinstance(url,str): continue
        u=urlsplit(url)
        if u.scheme not in ("http","https"): continue
        if u.hostname in ("127.0.0.1","localhost","::1"): continue
        # Synthetic fixtures only; drop credentials, query, fragment and headers.
        # Retain resource paths to map nested executable/model versions.
        seen.add((u.scheme+"://"+u.hostname+((":"+str(u.port)) if u.port else ""),u.path,params.get("method","UNKNOWN")))
    rows=[{"origin":o,"path":path,"method":m} for o,path,m in sorted(seen)]
    a.report.write_text(json.dumps({"scope":"Synthetic browser network observations; not a comprehensive privacy audit","resources":rows},indent=2)+"\n")
    assert rows,"No external resource requests captured; verify NetLog instrumentation"
    assert any("tesseract" in r["path"].lower() or "traineddata" in r["path"].lower() for r in rows),"OCR resources not captured"
    if a.local_pdf:
        assert not any("jspdf" in r["path"].lower() for r in rows),"PDF CDN request observed in candidate"
    else:
        assert any("jspdf" in r["path"].lower() for r in rows),"PDF CDN request not captured"
    unexpected=[r for r in rows if r["method"] not in ("GET","HEAD","OPTIONS")]
    assert not unexpected,"Non-read external request observed; inspect sanitized report"
    print("Captured",len(rows),"unique external resource/method combinations; no non-read methods observed.")
finally:
    a.netlog.unlink(missing_ok=True)
