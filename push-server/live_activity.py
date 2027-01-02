"""ActivityKit APNs payloads. Never send Expo tokens through this transport."""
import os, time, re, threading
import jwt
import httpx
from events import observations

TOPIC = "com.kaplanmustafa.matchdial.push-type.liveactivity"
APPLE_EPOCH = 978307200
TOKEN = re.compile(r"^[0-9a-f]{64,512}$")
_key_lock = threading.Lock()
_cached = ("",0)

def configured():
    if not all(os.environ.get(k) for k in ("APNS_PRIVATE_KEY","APNS_KEY_ID","APNS_TEAM_ID")):return False
    try: return bool(provider_token())
    except Exception: return False

def provider_token():
    global _cached
    with _key_lock:
        now=int(time.time())
        if _cached[0] and now-_cached[1]<2400:return _cached[0]
        key=os.environ["APNS_PRIVATE_KEY"].replace("\\n","\n")
        value=jwt.encode({"iss":os.environ["APNS_TEAM_ID"],"iat":now},key,algorithm="ES256",headers={"kid":os.environ["APNS_KEY_ID"]})
        _cached=(value,now)
        return value

def payload_for(state, lang, now):
    if state["status"] not in ("live","finished") or state["score"] is None: return None
    if not now-1200 <= state["observed"] <= now+60:return None
    finished=state["status"]=="finished"
    labels={"tr":("CANLI","MAÇ SONU","Skor güncel değil","Başlama saati"),"en":("LIVE","FULL TIME","Score not current","Kickoff")}
    live,end,stale,kickoff=labels.get(lang,labels["en"])
    content={"kickoff":state["kickoff"]-APPLE_EPOCH,"score":"–".join(map(str,state["score"])),
        "status":state["status"],"staleLabel":stale,"kickoffLabel":kickoff,
        "statusLabel":end if finished else live,"clock":None if finished else state.get("clock")}
    aps={"timestamp":int(now),"event":"end" if finished else "update","content-state":content}
    if finished:aps["dismissal-date"]=int(now+900)
    else:aps["stale-date"]=int(state["observed"]+1200)
    return {"aps":aps}

def send(client,token,payload):
    if not TOKEN.fullmatch(token):return "invalid"
    try:
        response=client.post("https://api.push.apple.com/3/device/"+token,
            headers={"authorization":"bearer "+provider_token(),"apns-topic":TOPIC,"apns-push-type":"liveactivity",
                "apns-priority":"5","apns-expiration":str(int(time.time()+120))},json=payload)
        if response.status_code==200:return "accepted"
        if response.status_code==410:return "invalid"
        # Do not delete tokens on credential/topic errors: operator must correct credentials.
        if response.status_code==400 and response.json().get("reason")=="BadDeviceToken":return "invalid"
        return "rejected"
    except Exception:return "unavailable"
