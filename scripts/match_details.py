"""Normalize only explicitly reported ESPN soccer summary fields."""
from datetime import datetime, timezone
import re
from official_fixtures import team_key

STAT_NAMES = {
    "possessionPct": "possession", "totalShots": "shots", "shotsOnTarget": "onTarget",
    "wonCorners": "corners", "cornerKicks": "corners", "foulsCommitted": "fouls",
    "yellowCards": "yellow", "redCards": "red", "offsides": "offsides",
}
EVENT_TYPES = {
    "goal": "goal", "penalty - scored": "goal", "penalty goal": "goal",
    "own goal": "ownGoal", "yellow card": "yellow", "red card": "red",
    "yellow red card": "red", "second yellow card": "red", "substitution": "substitution",
}
def obj(x): return x if isinstance(x, dict) else {}
def arr(x): return x if isinstance(x, list) else []
def label(x, limit=100):
    return x.strip()[:limit] if isinstance(x,str) and x.strip() else None
def identifier(x):
    return str(x) if isinstance(x,(str,int)) and not isinstance(x,bool) and re.fullmatch(r"\d{1,20}",str(x)) else None
def number(x, maximum, decimal=False):
    if isinstance(x,bool):return None
    try:
        v=float(str(x).strip().rstrip("%"))
        return round(v) if 0<=v<=maximum and (decimal or v.is_integer()) else None
    except (ValueError,TypeError,OverflowError):return None

def parse_summary(payload, match, espn_id, observed_at):
    """Fail closed unless event ID, date and both ordered teams match."""
    p=obj(payload); header=obj(p.get("header"))
    if identifier(header.get("id")) != espn_id:return None
    competitions=arr(header.get("competitions"))
    if not competitions:return None
    comp=obj(competitions[0])
    try:
        a=datetime.fromisoformat(comp["date"].replace("Z","+00:00"))
        b=datetime.fromisoformat(match["kickoffUTC"].replace("Z","+00:00"))
        if abs((a-b).total_seconds())>6*3600:return None
    except (KeyError,ValueError,TypeError,AttributeError):return None
    sides={}
    for row in arr(comp.get("competitors")):
        row=obj(row); team=obj(row.get("team")); side=row.get("homeAway")
        if side not in ("home","away"):continue
        expected=match[side+"Team"]["name"]
        names=[team.get("shortDisplayName"),team.get("displayName"),team.get("name")]
        if not any(isinstance(n,str) and team_key(n)==team_key(expected) for n in names):return None
        tid=identifier(team.get("id") or row.get("id"))
        if not tid or tid in sides:return None
        sides[tid]=side
    if set(sides.values())!={"home","away"}:return None
    stats={}
    for row in arr(obj(p.get("boxscore")).get("teams")):
        row=obj(row); side=sides.get(identifier(obj(row.get("team")).get("id")))
        if not side:continue
        for raw in arr(row.get("statistics")):
            raw=obj(raw); key=STAT_NAMES.get(raw.get("name"))
            if not key:continue
            val=number(raw.get("displayValue",raw.get("value")),100 if key=="possession" else 200,key=="possession")
            if val is not None:stats.setdefault(key,{})[side]=int(val)
    paired=[{"key":key,**values} for key,values in stats.items() if set(values)=={"home","away"}]
    events=[]; seen=set()
    for raw in arr(p.get("keyEvents")):
        row=obj(raw); kind=EVENT_TYPES.get(str(obj(row.get("type")).get("text","")).strip().lower())
        side=sides.get(identifier(obj(row.get("team")).get("id")))
        minute=label(obj(row.get("clock")).get("displayValue"),16)
        if not kind or not side or not minute or not re.fullmatch(r"\d{1,3}(?:\+\d{1,2})?['’′]?",minute):continue
        text=label(row.get("text"),180)
        participants=[]
        for participant in arr(row.get("participants")):
            athlete=obj(obj(participant).get("athlete"))
            name=label(athlete.get("displayName") or athlete.get("fullName"))
            if name:participants.append(name)
        name=" / ".join(participants[:2]) or text
        key=(kind,side,minute,name)
        if key in seen:continue
        seen.add(key);events.append({"kind":kind,"side":side,"minute":minute,**({"player":name} if name else {})})
        if len(events)>=100:break
    def minute_order(e):
        parts=re.findall(r"\d+",e["minute"])
        return tuple(int(x) for x in (parts+["0"])[:2])
    events.sort(key=minute_order)
    lineups={}
    for raw in arr(p.get("rosters")):
        row=obj(raw);side=sides.get(identifier(obj(row.get("team")).get("id")))
        if not side:continue
        starters=[];names=set()
        for raw_player in arr(row.get("roster")):
            player=obj(raw_player)
            if player.get("starter") is not True:continue
            athlete=obj(player.get("athlete"));name=label(athlete.get("displayName") or athlete.get("fullName"))
            if not name or name in names:continue
            names.add(name);jersey=label(str(player.get("jersey") or ""),4)
            starters.append({"name":name,**({"number":jersey} if jersey and jersey.isdigit() else {})})
        # Partial and projected rosters are not a confirmed starting XI.
        if len(starters)==11:lineups[side]=starters
    state=obj(obj(comp.get("status")).get("type")).get("state")
    if state not in ("pre","in","post"):return None
    if state=="pre":paired=[];events=[]
    if not (paired or events or lineups):return None
    return {"source":"ESPN","observedAt":observed_at,"state":{"pre":"scheduled","in":"live","post":"finished"}[state],
            "stats":paired,"events":events,"lineups":lineups}
