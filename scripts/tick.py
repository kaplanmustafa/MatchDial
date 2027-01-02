"""Wakes the MatchDial server so scores and alerts advance even when no app is open.

Holds no fixture data and no provider key: it sends a short-lived GitHub identity and
prints counters. While a match is on it repeats, because GitHub starts schedules late.
"""
import json, os, time, urllib.error, urllib.parse, urllib.request

API = "https://matchdial-push-kaplan.onrender.com/internal/tick"
AUDIENCE = "matchdial-push-worker"
EVERY, RUN_FOR = 240, 50 * 60

def tick():
    url = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"]
    url += ("&" if "?" in url else "?") + urllib.parse.urlencode({"audience": AUDIENCE})
    ask = urllib.request.Request(url, headers={"Authorization": "Bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    with urllib.request.urlopen(ask, timeout=30) as res: token = json.load(res)["value"]
    call = urllib.request.Request(API, data=b"{}", headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(call, timeout=160) as res: return json.load(res)

def main():
    started, failures = time.monotonic(), 0
    while True:
        try:
            d = tick(); failures = 0; again = d["again"]
            print("requests", int(d["requests"]), "used today", int(d["used"]), "queued", int(d["queued"]), "accepted", int(d["accepted"]), flush=True)
        except (OSError, KeyError, ValueError) as e:
            # Status only: never print tokens, headers or bodies.
            failures += 1; again = True
            print("tick failed:", type(e).__name__, getattr(e, "code", ""), flush=True)
            if failures >= 3: raise SystemExit("Server unreachable three times in a row.") from None
        if not again or time.monotonic() - started + EVERY > RUN_FOR: return
        time.sleep(EVERY)

if __name__ == "__main__": main()
