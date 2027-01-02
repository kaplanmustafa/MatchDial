"""Provider-verified fixture transitions. No speculative goals or kickoff alerts."""
from datetime import datetime, timezone
import re

ID = re.compile(r"^[a-zA-Z0-9_-]{1,160}$")
SOURCES = {"ESPN", "API-Football"}
KINDS = {"start", "score", "end"}

def timestamp(s):
    if not isinstance(s, str): return None
    try:
        d = datetime.fromisoformat(s.replace("Z", "+00:00"))
        return d.timestamp() if d.tzinfo else None
    except (ValueError, OverflowError): return None

def ident(s):
    return isinstance(s, str) and bool(ID.fullmatch(s))

def score(m):
    a, b = m.get("homeScore"), m.get("awayScore")
    return [a,b] if type(a) is int and type(b) is int and 0 <= a <= 99 and 0 <= b <= 99 else None

def observations(payload, now):
    """Ignore stale/reordered feed, unrelated rows and unknown source values."""
    feed_time = timestamp(payload.get("updatedAt"))
    if feed_time is None or not now-1200 <= feed_time <= now+60: raise ValueError("Stale or invalid feed")
    rows = payload.get("matches")
    if not isinstance(rows,list) or not 0 < len(rows) <= 3000: raise ValueError("Invalid fixtures")
    result = {}
    for m in rows:
        if not isinstance(m,dict) or not ident(m.get("id")): raise ValueError("Invalid fixture")
        mid = m["id"]
        if mid in result: raise ValueError("Duplicate fixture")
        kickoff = timestamp(m.get("kickoffUTC"))
        if kickoff is None or not now-14400 <= kickoff <= now+3600: continue
        h,a = m.get("homeTeam"),m.get("awayTeam")
        if not isinstance(h,dict) or not isinstance(a,dict) or not ident(h.get("id")) or not ident(a.get("id")): continue
        names = [h.get("shortName"),a.get("shortName")]
        if not all(isinstance(n,str) and 0<len(n)<=24 for n in names): continue
        status = m.get("status","scheduled")
        if status == "scheduled":
            # Record scheduled baseline only before kickoff; never regress a live fixture.
            result[mid] = dict(status=status, observed=feed_time, kickoff=kickoff, teams=[h["id"],a["id"]], names=names, score=None)
            continue
        observed = timestamp(m.get("scoreUpdatedAt"))
        pair = score(m)
        if status not in ("live","finished") or m.get("scoreSource") not in SOURCES or observed is None or not now-1200 <= observed <= now+60 or kickoff>now+60 or pair is None: continue
        clock=m.get("displayClock")
        if not isinstance(clock,str) or not re.fullmatch(r"(?:[0-9]{1,3}(?:\+[0-9]{1,2})?[′']?|HT|ET|PEN)",clock):clock=None
        result[mid] = dict(status=status, observed=observed, kickoff=kickoff, teams=[h["id"],a["id"]], names=names, score=pair, clock=clock)
    return result

def transition(old, new):
    """Return (accepted snapshot, event kind). First observation is baseline only."""
    if old is None: return new,None
    if new["observed"] <= old["observed"] or old["teams"] != new["teams"] or old["kickoff"] != new["kickoff"]:
        return old,None
    a,b = old["status"],new["status"]
    if a=="finished" or a=="live" and b=="scheduled": return old,None
    if b=="scheduled": return new,None
    if b=="finished" and a in ("scheduled","live"): return new,"end"
    if b=="live" and a=="scheduled": return new,"start"
    if a==b=="live" and old["score"] != new["score"]: return new,"score"
    return new,None

def message(event, lang, token):
    labels = {"tr":{"start":"Maç başladı","score":"Skor güncellendi","end":"Maç sona erdi"},
              "en":{"start":"Match started","score":"Score updated","end":"Full time"}}
    s = event["snapshot"]
    return {"to":token,"title":f'{s["names"][0]} {s["score"][0]}–{s["score"][1]} {s["names"][1]}',
            "body":labels.get(lang,labels["en"])[event["kind"]],"sound":"default","ttl":180,
            "data":{"matchId":event["matchId"],"kind":event["kind"],"eventId":event["id"]}}
