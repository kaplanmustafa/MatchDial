"""MatchDial remote push pilot. Tokens and auth secrets must never appear in logs."""
import gzip, hashlib, json, os, re, secrets, threading, time, urllib.request
from pathlib import Path
from flask import Flask, Response, request, jsonify
import jwt
from jwt import PyJWKClient
import psycopg
import httpx
from concurrent.futures import ThreadPoolExecutor
import live_activity as la
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from events import observations, transition, message, ident, KINDS
import highlightly
from feed import Feed

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 2_000_000
TOKEN = re.compile(r"^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]{8,100}\]$")
SECRET = re.compile(r"^[a-f0-9]{64}$")
AUDIENCE = "matchdial-push-worker"
ISSUER = "https://token.actions.githubusercontent.com"
JWKS = PyJWKClient(ISSUER+"/.well-known/jwks")
REPO = "kaplanmustafa/MatchDial"
MAX_INSTALLATIONS = 100

def db():
    return psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=12, row_factory=dict_row)

def init():
    with db() as conn:
        conn.execute(Path(__file__).with_name("schema.sql").read_text())

def digest(s): return hashlib.sha256(s.encode()).hexdigest()
def error(code, status): return jsonify(error=code),status
def body():
    data = request.get_json(silent=True)
    if not isinstance(data,dict): raise ValueError()
    return data

def bearer_hash():
    raw=request.headers.get("Authorization","")
    if not raw.startswith("Bearer ") or not SECRET.fullmatch(raw[7:]): raise PermissionError()
    return digest(raw[7:])

def prefs(d):
    teams,kinds,lang=d.get("teams"),d.get("kinds"),d.get("lang")
    if not isinstance(teams,list) or len(teams)>100 or not all(ident(t) for t in teams): raise ValueError()
    if not isinstance(kinds,list) or len(kinds)>3 or not all(isinstance(k,str) and k in KINDS for k in kinds): raise ValueError()
    if lang not in ("tr","en"): raise ValueError()
    return sorted(set(teams)),sorted(set(kinds)),lang

def expo(path, data):
    req=urllib.request.Request("https://exp.host/--/api/v2/push/"+path,
        data=json.dumps(data).encode(),headers={"Content-Type":"application/json","Accept":"application/json"},method="POST")
    with urllib.request.urlopen(req,timeout=15) as res:
        return json.load(res)["data"]

def ticket_ok(ticket):
    return isinstance(ticket,dict) and ticket.get("status")=="ok" and isinstance(ticket.get("id"),str)

class PgStore:
    """Feed state and the daily request counter."""
    def load(self):
        with db() as c: return {r["key"]:r["value"] for r in c.execute("SELECT key,value FROM feed_state").fetchall()}
    def save(self,key,value):
        with db() as c: c.execute("""INSERT INTO feed_state(key,value) VALUES(%s,%s)
            ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now()""",(key,Jsonb(value)))
    def take(self,day,cap):
        # One atomic statement: parallel callers can never both take the last unit.
        with db() as c: return c.execute("""INSERT INTO feed_usage(day,used) VALUES(%s,1)
            ON CONFLICT(day) DO UPDATE SET used=feed_usage.used+1 WHERE feed_usage.used<%s RETURNING used""",(day,cap)).fetchone() is not None
    def used(self,day):
        with db() as c: row=c.execute("SELECT used FROM feed_usage WHERE day=%s",(day,)).fetchone()
        return row["used"] if row else 0
    def sync(self,day,used):
        with db() as c: c.execute("""INSERT INTO feed_usage(day,used) VALUES(%s,%s)
            ON CONFLICT(day) DO UPDATE SET used=GREATEST(feed_usage.used,excluded.used)""",(day,used))

feed=Feed(PgStore(),lambda path,params:highlightly.request(path,params,os.environ["HIGHLIGHTLY_KEY"]))
last_check=0.0

def refresh_feed(limit):
    """Returns the number of provider requests made; failures leave the stored copy in place."""
    if not os.environ.get("HIGHLIGHTLY_KEY"): return 0
    try:
        with db() as c: feed.followers={r["t"] for r in c.execute("SELECT DISTINCT unnest(teams) t FROM installations WHERE expires_at>now()").fetchall()}
        return feed.refresh(time.time(),limit)
    except Exception as e:
        # Type and status only: no provider body, key or URL.
        app.logger.warning("feed refresh failed: %s %s",type(e).__name__,getattr(e,"status",""))
        return 0

def notify():
    now=time.time();payload=feed.payload(now)
    # Each score carries its own observation time; a stored schedule stays valid without a new request.
    payload={**payload,"updatedAt":highlightly.iso(now),"matches":payload["matches"]+payload.pop("internationalMatches")}
    try: queued=enqueue(payload,now)
    except ValueError: queued=0
    return dict(queued=queued,accepted=dispatch(),liveAccepted=dispatch_live(payload,now))

def notify_quietly():
    try: notify()
    except Exception as e: app.logger.warning("notification pass failed: %s",type(e).__name__)

@app.get("/v1/matches")
def fixtures():
    """Stored fixtures for the MatchDial app. At most one caller per 20 s may trigger a due refresh."""
    global last_check
    feed.viewed=time.time()
    if time.monotonic()-last_check>=20 or not last_check:
        last_check=time.monotonic()
        if refresh_feed(2): threading.Thread(target=notify_quietly,daemon=True).start()
    body=feed.body
    if body is None or time.time()-body[3]>600:
        payload=feed.payload(time.time())
        if not payload["matches"] and not payload["internationalMatches"]: return error("not_ready",503)
        raw=json.dumps(payload,ensure_ascii=False,separators=(",",":")).encode()
        body=feed.body=(digest(raw.decode())[:32],raw,gzip.compress(raw,6),time.time())
    tag,raw,packed,_=body
    res=Response(status=304) if request.if_none_match.contains_weak(tag) else Response(raw,mimetype="application/json")
    if res.status_code==200 and "gzip" in request.headers.get("Accept-Encoding",""):
        res.set_data(packed);res.headers["Content-Encoding"]="gzip"
    res.set_etag(tag,weak=True);res.headers.update({"Cache-Control":"private, no-cache","Vary":"Accept-Encoding","X-Robots-Tag":"noindex"})
    return res

@app.errorhandler(ValueError)
def invalid(_): return error("invalid_request",400)
@app.errorhandler(PermissionError)
def unauthorized(_): return error("unauthorized",401)
@app.errorhandler(psycopg.Error)
def unavailable(_): return error("temporarily_unavailable",503)

@app.get("/healthz")
def health():
    return jsonify(ok=True)

@app.get("/readyz")
def ready():
    with db() as c: c.execute("SELECT 1 FROM installations LIMIT 1")
    return jsonify(ok=True)

@app.post("/v1/challenges")
def challenge():
    ah=bearer_hash(); d=body(); token=d.get("token")
    if not isinstance(token,str) or not TOKEN.fullmatch(token): raise ValueError()
    teams,kinds,lang=prefs(d)
    cid,proof=secrets.token_hex(16),secrets.token_hex(32)
    with db() as c:
        c.execute("SELECT pg_advisory_xact_lock(424201)")
        c.execute("DELETE FROM challenges WHERE expires_at<now()")
        if c.execute("SELECT count(*) n FROM challenges").fetchone()["n"]>=30: return error("rate_limited",429)
        if c.execute("SELECT 1 FROM challenges WHERE (token=%s OR auth_hash=%s) AND created_at>now()-interval '60 seconds'",(token,ah)).fetchone(): return error("rate_limited",429)
        c.execute("DELETE FROM challenges WHERE token=%s OR auth_hash=%s",(token,ah))
        c.execute("INSERT INTO challenges(id,token,auth_hash,proof_hash,teams,kinds,lang,expires_at) VALUES(%s,%s,%s,%s,%s,%s,%s,now()+interval '5 minutes')",
                  (cid,token,ah,digest(proof),teams,kinds,lang))
    try:
        result=expo("send",{"to":token,"title":"MatchDial","body":"Bildirim bağlantısı doğrulanıyor." if lang=="tr" else "Verifying notification connection.",
            "ttl":120,"data":{"kind":"push-enrollment","challengeId":cid,"proof":proof}})
        if isinstance(result,list): result=result[0] if len(result)==1 else None
        if not ticket_ok(result): return error("push_unavailable",503)
    except Exception: return error("push_unavailable",503)
    return jsonify(challengeId=cid),202

@app.post("/v1/confirm")
def confirm():
    ah=bearer_hash(); d=body(); cid,proof=d.get("challengeId"),d.get("proof")
    if not isinstance(cid,str) or not re.fullmatch(r"[a-f0-9]{32}",cid) or not isinstance(proof,str) or not SECRET.fullmatch(proof): raise ValueError()
    with db() as c:
        c.execute("SELECT pg_advisory_xact_lock(424201)")
        row=c.execute("SELECT * FROM challenges WHERE id=%s AND auth_hash=%s AND expires_at>now() FOR UPDATE",(cid,ah)).fetchone()
        if not row or not secrets.compare_digest(row["proof_hash"],digest(proof)): raise PermissionError()
        c.execute("DELETE FROM installations WHERE expires_at<now()")
        if c.execute("SELECT count(*) n FROM installations WHERE auth_hash<>%s AND token<>%s",(ah,row["token"])).fetchone()["n"]>=MAX_INSTALLATIONS: return error("pilot_full",503)
        c.execute("DELETE FROM installations WHERE token=%s AND auth_hash<>%s",(row["token"],ah))
        # New proof / token rotation discards old queued deliveries for this installation.
        c.execute("DELETE FROM deliveries WHERE auth_hash=%s",(ah,))
        c.execute("""INSERT INTO installations(auth_hash,token,teams,kinds,lang,expires_at) VALUES(%s,%s,%s,%s,%s,now()+interval '45 days')
            ON CONFLICT(auth_hash) DO UPDATE SET token=excluded.token,teams=excluded.teams,kinds=excluded.kinds,lang=excluded.lang,expires_at=excluded.expires_at""",
            (ah,row["token"],row["teams"],row["kinds"],row["lang"]))
        c.execute("DELETE FROM challenges WHERE id=%s",(cid,))
    return jsonify(active=True)

@app.put("/v1/installation")
def update():
    ah=bearer_hash(); d=body(); teams,kinds,lang=prefs(d)
    token=d.get("token")
    if not isinstance(token,str) or not TOKEN.fullmatch(token): raise ValueError()
    with db() as c:
        row=c.execute("""UPDATE installations SET teams=%s,kinds=%s,lang=%s,expires_at=now()+interval '45 days'
             WHERE auth_hash=%s AND token=%s AND expires_at>now() RETURNING auth_hash""",(teams,kinds,lang,ah,token)).fetchone()
        if not row: return error("registration_required",409)
    return jsonify(active=True)

@app.delete("/v1/installation")
def remove():
    ah=bearer_hash()
    with db() as c:
        c.execute("DELETE FROM challenges WHERE auth_hash=%s",(ah,))
        c.execute("DELETE FROM installations WHERE auth_hash=%s",(ah,))
    return jsonify(active=False)

@app.put("/v1/live-activity")
def register_live():
    ah=bearer_hash();d=body()
    aid,mid,token=d.get("activityId"),d.get("matchId"),d.get("token")
    if not ident(aid) or not ident(mid) or not isinstance(token,str) or not la.TOKEN.fullmatch(token):raise ValueError()
    if not la.configured():return error("live_push_unavailable",503)
    with db() as c:
        if not c.execute("SELECT 1 FROM installations WHERE auth_hash=%s AND expires_at>now()",(ah,)).fetchone():raise PermissionError()
        # Only the authenticated installation may modify its row.
        if c.execute("SELECT 1 FROM live_activities WHERE token=%s AND auth_hash<>%s",(token,ah)).fetchone():return error("token_conflict",409)
        c.execute("""INSERT INTO live_activities(auth_hash,activity_id,match_id,token,expires_at) VALUES(%s,%s,%s,%s,now()+interval '8 hours')
            ON CONFLICT(auth_hash) DO UPDATE SET activity_id=excluded.activity_id,match_id=excluded.match_id,
              token=excluded.token,expires_at=CASE WHEN live_activities.activity_id=excluded.activity_id THEN live_activities.expires_at ELSE excluded.expires_at END,
              last_observed=CASE WHEN live_activities.token=excluded.token AND live_activities.activity_id=excluded.activity_id THEN live_activities.last_observed ELSE 0 END
            """,(ah,aid,mid,token))
    return jsonify(active=True)

@app.delete("/v1/live-activity")
def remove_live():
    ah=bearer_hash();d=body()
    if not ident(d.get("activityId")):raise ValueError()
    with db() as c:c.execute("DELETE FROM live_activities WHERE auth_hash=%s AND activity_id=%s",(ah,d["activityId"]))
    return jsonify(active=False)

def dispatch_live(payload,now):
    if not la.configured():return 0
    try:states=observations(payload,now)
    except ValueError:return 0
    states={mid:state for mid,state in states.items() if la.payload_for(state,"en",now)}
    with db() as c:
        c.execute("SELECT pg_advisory_xact_lock(424204)")
        c.execute("DELETE FROM live_activities WHERE expires_at<now()")
        rows=c.execute("""SELECT l.*,i.lang FROM live_activities l JOIN installations i USING(auth_hash)
           WHERE l.expires_at>now() AND i.expires_at>now() AND l.match_id=ANY(%s::text[])
           AND (l.last_attempt_at IS NULL OR l.last_attempt_at<now()-interval '2 minutes')
           ORDER BY l.last_attempt_at NULLS FIRST LIMIT 30 FOR UPDATE OF l SKIP LOCKED""",(list(states),)).fetchall()
        jobs=[]
        for r in rows:
            state=states[r["match_id"]]
            if state["observed"]<=r["last_observed"]:continue
            message=la.payload_for(state,r["lang"],now)
            if not message:continue
            c.execute("UPDATE live_activities SET last_attempt_at=now() WHERE auth_hash=%s AND activity_id=%s",(r["auth_hash"],r["activity_id"]))
            jobs.append((r,state,message))
    if not jobs:return 0
    # Bounded concurrency; never log tokens or key material.
    with httpx.Client(http2=True,timeout=8.0) as client,ThreadPoolExecutor(max_workers=6) as pool:
        results=list(pool.map(lambda j:la.send(client,j[0]["token"],j[2]),jobs))
    accepted=0
    with db() as c:
        for (r,state,msg),result in zip(jobs,results):
            where=(r["auth_hash"],r["activity_id"],r["token"])
            if result=="accepted":
                accepted+=1
                if msg["aps"]["event"]=="end":
                    c.execute("DELETE FROM live_activities WHERE auth_hash=%s AND activity_id=%s AND token=%s",where)
                else:
                    c.execute("UPDATE live_activities SET last_observed=GREATEST(last_observed,%s) WHERE auth_hash=%s AND activity_id=%s AND token=%s",(state["observed"],*where))
            elif result=="invalid":
                c.execute("DELETE FROM live_activities WHERE auth_hash=%s AND activity_id=%s AND token=%s",where)
    return accepted

def authorized_worker():
    raw=request.headers.get("Authorization","")
    if not raw.startswith("Bearer "): raise PermissionError()
    try:
        token=raw[7:]
        claims=jwt.decode(token,JWKS.get_signing_key_from_jwt(token).key,algorithms=["RS256"],audience=AUDIENCE,issuer=ISSUER,options={"require":["exp","iat","sub","repository","ref","workflow_ref","event_name"]})
        if claims["repository"].lower()!=REPO.lower() or claims["ref"]!="refs/heads/main" or claims["workflow_ref"].lower()!=f"{REPO}/.github/workflows/update-matches.yml@refs/heads/main".lower() or claims["event_name"] not in ("schedule","workflow_dispatch"): raise PermissionError()
    except Exception: raise PermissionError() from None

def enqueue(payload, now):
    rows=observations(payload,now)
    with db() as c:
        c.execute("SELECT pg_advisory_xact_lock(424202)")
        c.execute("DELETE FROM installations WHERE expires_at<now()")
        c.execute("DELETE FROM challenges WHERE expires_at<now()")
        c.execute("DELETE FROM snapshots WHERE updated_at<now()-interval '7 days'")
        c.execute("DELETE FROM deliveries WHERE created_at<now()-interval '7 days'")
        count=0
        for mid,new in rows.items():
            old=c.execute("SELECT state FROM snapshots WHERE match_id=%s",(mid,)).fetchone()
            state,kind=transition(old["state"] if old else None,new)
            if old and state==old["state"]: continue
            c.execute("""INSERT INTO snapshots(match_id,state) VALUES(%s,%s)
                ON CONFLICT(match_id) DO UPDATE SET state=excluded.state,updated_at=now()""",(mid,Jsonb(state)))
            if kind:
                eid=digest(json.dumps([mid,kind,state["observed"],state["score"]],separators=(",",":")))
                event=dict(id=eid,matchId=mid,kind=kind,snapshot=state)
                count+=c.execute("""INSERT INTO deliveries(event_id,auth_hash,event)
                    SELECT %s,auth_hash,%s FROM installations WHERE expires_at>now()
                    AND teams && %s::text[] AND %s=ANY(kinds) ON CONFLICT DO NOTHING""",
                    (eid,Jsonb(event),state["teams"],kind)).rowcount
        return count

def dispatch():
    # Reserve durably BEFORE network I/O. Ambiguous sends are not replayed.
    with db() as c:
        c.execute("SELECT pg_advisory_xact_lock(424203)")
        c.execute("UPDATE deliveries SET state='expired' WHERE state='pending' AND created_at<now()-interval '5 minutes'")
        rows=c.execute("""SELECT d.event_id,d.auth_hash,d.event,i.token,i.lang FROM deliveries d
          JOIN installations i USING(auth_hash) WHERE d.state='pending' AND i.expires_at>now()
          AND i.teams && ARRAY(SELECT jsonb_array_elements_text(d.event->'snapshot'->'teams'))
          AND (d.event->>'kind')=ANY(i.kinds) ORDER BY d.created_at LIMIT 100 FOR UPDATE OF d SKIP LOCKED""").fetchall()
        for r in rows:
            c.execute("UPDATE deliveries SET state='reserved' WHERE event_id=%s AND auth_hash=%s",(r["event_id"],r["auth_hash"]))
    if not rows:return 0
    try:
        tickets=expo("send",[message(r["event"],r["lang"],r["token"]) for r in rows])
        if not isinstance(tickets,list) or len(tickets)!=len(rows): raise ValueError()
    except Exception:
        # Reservations remain non-retryable (unknown whether Expo accepted).
        return 0
    accepted=0
    with db() as c:
        for r,t in zip(rows,tickets):
            ok=ticket_ok(t)
            c.execute("UPDATE deliveries SET state=%s,ticket=%s WHERE event_id=%s AND auth_hash=%s",
                      ("accepted" if ok else "rejected",t["id"] if ok else None,r["event_id"],r["auth_hash"]))
            if ok:accepted+=1
            elif isinstance(t,dict) and (t.get("details") or {}).get("error")=="DeviceNotRegistered":
                c.execute("DELETE FROM installations WHERE auth_hash=%s AND token=%s",(r["auth_hash"],r["token"]))
    return accepted

def receipts():
    with db() as c:
        rows=c.execute("""SELECT d.event_id,d.auth_hash,d.ticket,i.token FROM deliveries d JOIN installations i USING(auth_hash)
          WHERE d.state='accepted' AND d.created_at<now()-interval '15 minutes' ORDER BY d.created_at LIMIT 200""").fetchall()
    if not rows:return
    try:
        results=expo("getReceipts",{"ids":[r["ticket"] for r in rows]})
        if not isinstance(results,dict): return
    except Exception:return
    with db() as c:
        for r in rows:
            t=results.get(r["ticket"])
            if not isinstance(t,dict):continue
            c.execute("UPDATE deliveries SET state=%s WHERE event_id=%s AND auth_hash=%s AND ticket=%s",
                ("delivered_to_provider" if t.get("status")=="ok" else "receipt_error",r["event_id"],r["auth_hash"],r["ticket"]))
            if (t.get("details") or {}).get("error")=="DeviceNotRegistered":
                c.execute("DELETE FROM installations WHERE auth_hash=%s AND token=%s",(r["auth_hash"],r["token"]))

@app.post("/internal/tick")
def tick():
    authorized_worker()
    made=refresh_feed(20)
    sent=notify();receipts()
    now=time.time();day=time.strftime("%Y-%m-%d",time.gmtime(now))
    # The worker keeps calling while a match is on, and while a first load is incomplete.
    return jsonify(requests=made,used=feed.store.used(day),again=feed.active(now) or made>=20,**sent)

if __name__=="__main__":
    init()
