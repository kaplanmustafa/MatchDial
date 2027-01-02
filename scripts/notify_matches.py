"""Called only by the existing fixture workflow, after validated data is committed."""
import json, os, time, urllib.parse, urllib.request
from datetime import datetime
from pathlib import Path

API="https://matchdial-push-kaplan.onrender.com/internal/tick"
AUDIENCE="matchdial-push-worker"

def active_window(payload,now):
    for row in payload.get("matches",[]):
        try:
            when=datetime.fromisoformat(row["kickoffUTC"].replace("Z","+00:00")).timestamp()
        except (KeyError,TypeError,ValueError):continue
        if now-5*3600<=when<=now+3600:return True
    return False

def main():
    payload=json.loads(Path("data/matches.json").read_text())
    # The public file keeps international fixtures separate for legacy clients.
    payload["matches"] = payload.get("matches",[]) + payload.pop("internationalMatches",[])
    if not active_window(payload,time.time()):
        print("Push worker: no fixture window.")
        return
    url=os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"]
    url+=("&" if "?" in url else "?")+urllib.parse.urlencode({"audience":AUDIENCE})
    request=urllib.request.Request(url,headers={"Authorization":"Bearer "+os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    try:
        with urllib.request.urlopen(request,timeout=30) as res: token=json.load(res)["value"]
        call=urllib.request.Request(API,data=json.dumps(payload).encode(),headers={"Authorization":"Bearer "+token,"Content-Type":"application/json"},method="POST")
        with urllib.request.urlopen(call,timeout=160) as res:
            d=json.load(res)
        print("Push worker: queued",int(d["queued"]),"accepted",int(d["accepted"]))
    except Exception:
        # Avoid logging provider response bodies, tokens or request headers.
        raise SystemExit("Push worker failed; fixture update is unaffected.") from None
if __name__=="__main__":main()
