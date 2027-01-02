"""Highlightly client and response normalisation. Only explicitly reported fields are kept."""
import json, re, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
from teams import TR, team

BASE = "https://soccer.highlightly.net"
SOURCE = "Highlightly"
LEAGUES = {
    "super_lig": 173537, "turkish_cup": 176090, "super_cup": 469685,
    "champions_league": 2486, "europa_league": 3337, "conference_league": 722432,
    "premier_league": 33973, "la_liga": 119924, "bundesliga": 67162, "serie_a": 115669, "ligue_1": 52695,
}
DOMESTIC = ("super_lig", "turkish_cup", "super_cup")
INTERNATIONAL = ("premier_league", "la_liga", "bundesliga", "serie_a", "ligue_1")
LIVE = {"First half", "Second half", "Half time", "Extra time", "Break time", "Penalties", "In progress", "Suspended", "Interrupted"}
FINISHED = {"Finished", "Finished after penalties", "Finished after extra time", "Awarded"}
EVENTS = {"Goal": "goal", "Penalty": "goal", "Own Goal": "ownGoal", "Yellow Card": "yellow", "Red Card": "red", "Substitution": "substitution"}
STATS = {"Shots on target": "onTarget", "Corners": "corners", "Fouls": "fouls", "Yellow cards": "yellow", "Red cards": "red", "Offsides": "offsides"}
ROUNDS = {"Final": "Final", "Semi-finals": "Yarı Final", "Quarter-finals": "Çeyrek Final", "Round of 16": "Son 16", "Round of 32": "Son 32", "Play-offs": "Play-off", "Playoff round": "Play-off"}

class ProviderError(Exception):
    def __init__(self, status=0):
        super().__init__(f"provider status {status}"); self.status = status

def request(path, params, key):
    """One HTTP request, never retried here: each attempt costs quota.
    Returns (json, used_today or None). The key and response bodies are never logged."""
    url = BASE + path + ("?" + urllib.parse.urlencode(params) if params else "")
    req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "MatchDial/1.0", "x-rapidapi-key": key})
    try:
        with urllib.request.urlopen(req, timeout=12) as res:
            headers, data = res.headers, json.loads(res.read(8_000_000))
    except urllib.error.HTTPError as e: raise ProviderError(e.code) from None
    except (OSError, ValueError): raise ProviderError() from None
    try: used = int(headers["x-ratelimit-requests-limit"]) - int(headers["x-ratelimit-requests-remaining"])
    except (KeyError, TypeError, ValueError): used = None
    return data, used

def obj(x): return x if isinstance(x, dict) else {}
def arr(x): return x if isinstance(x, list) else []
def text(x, limit=100): return x.strip()[:limit] if isinstance(x, str) and x.strip() else None
def whole(x, maximum):
    return int(x) if isinstance(x, (int, float)) and not isinstance(x, bool) and 0 <= x <= maximum and float(x).is_integer() else None
def iso(ts): return datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
def epoch(s):
    try:
        d = datetime.fromisoformat(s.replace("Z", "+00:00"))
        return int(d.timestamp()) if d.tzinfo else None
    except (AttributeError, ValueError, OverflowError): return None

def score(value):
    m = re.fullmatch(r"\s*(\d{1,2})\s*-\s*(\d{1,2})\s*", value) if isinstance(value, str) else None
    return [int(m[1]), int(m[2])] if m else None

def round_label(value):
    value = text(value, 60)
    if not value: return None
    m = re.fullmatch(r"(?:Regular Season|League Stage|Group Stage) - (\d{1,2})", value)
    return f"Hafta {m[1]}" if m else ROUNDS.get(value, value)

def clock(state):
    kind = state.get("description")
    if kind in ("Half time", "Break time"): return "HT"
    if kind == "Penalties": return "PEN"
    if kind in ("Suspended", "Interrupted"): return None
    minute = whole(state.get("clock"), 130)
    return f"{minute}'" if minute is not None else None

def match(row, league, now):
    """Normalise one list row. None means: not a playable, dated fixture between two known teams."""
    row = obj(row); mid = row.get("id"); state = obj(row.get("state")); kickoff = epoch(row.get("date"))
    if type(mid) is not int or kickoff is None or obj(row.get("league")).get("id") != LEAGUES[league]: return None
    country = "TR" if league in DOMESTIC else None
    home, away = team(obj(row.get("homeTeam")).get("name"), country), team(obj(row.get("awayTeam")).get("name"), country)
    if not home or not away or home["id"] == away["id"]: return None
    kind = state.get("description"); pair = score(obj(state.get("score")).get("current"))
    if kind == "Not started": status = "scheduled"
    elif kind in LIVE and pair: status = "live"
    elif kind in FINISHED and pair: status = "finished"
    else: status = "hidden"  # postponed, cancelled, abandoned, unconfirmed or unknown
    out = dict(id=f"hl-{mid}", league=league, kickoff=kickoff, round=round_label(row.get("round")), home=home, away=away, status=status)
    if status in ("live", "finished"):
        out.update(score=pair, observed=int(now))
        if status == "live": out["clock"] = clock(state)
    return out

def page(data):
    data = obj(data); rows = data.get("data"); total = obj(data.get("pagination")).get("totalCount")
    if not isinstance(rows, list) or type(total) is not int: raise ProviderError()
    return rows, total

def standings(data):
    """A complete, consistent league table or nothing."""
    groups = arr(obj(data).get("groups"))
    if len(groups) != 1: return {}
    table = {}
    for raw in arr(obj(groups[0]).get("standings")):
        raw = obj(raw); total = obj(raw.get("total")); t = team(obj(raw.get("team")).get("name"), "TR")
        names = ("games", "wins", "draws", "loses", "scoredGoals", "receivedGoals")
        values = [whole(total.get(n), 400) for n in names]
        rank, points = whole(raw.get("position"), 40), raw.get("points")
        # Points may be deducted below zero; the app shows non-negative values only.
        if not t or t["id"] in table or not rank or None in values or type(points) is not int or points < 0: return {}
        games, w, d, l, gf, ga = values
        if games != w + d + l: return {}
        table[t["id"]] = dict(teamId=t["id"], name=t["name"], rank=rank, played=games, wins=w, draws=d, losses=l,
                              points=points, goalsFor=gf, goalsAgainst=ga, goalDiff=gf - ga)
    return table if len(table) >= 10 and sorted(r["rank"] for r in table.values()) == list(range(1, len(table) + 1)) else {}

def sides(home, away, m):
    """Map provider team ids to home/away; refuse a response for a different fixture."""
    h, a = obj(home), obj(away)
    country = "TR" if m["league"] in DOMESTIC else None
    th, ta = team(h.get("name"), country), team(a.get("name"), country)
    if not th or not ta or th["id"] != m["home"]["id"] or ta["id"] != m["away"]["id"]: return None
    return {h.get("id"): "home", a.get("id"): "away"} if h.get("id") != a.get("id") else None

def details(data, m):
    """Events, statistics and venue from the match detail response."""
    row = obj(data[0]) if isinstance(data, list) and data else obj(data)
    side = sides(row.get("homeTeam"), row.get("awayTeam"), m) if f"hl-{row.get('id')}" == m["id"] else None
    if not side: return None
    events = []
    for raw in arr(row.get("events")):
        raw = obj(raw); kind, where = EVENTS.get(raw.get("type")), side.get(obj(raw.get("team")).get("id")); minute = str(raw.get("time") or "")
        if not kind or not where or not re.fullmatch(r"\d{1,3}(?:\+\d{1,2})?", minute): continue
        names = [text(raw.get("player"))]
        # The provider names the player leaving first; show the one coming on first.
        if kind == "substitution": names.insert(0, text(raw.get("substituted")))
        elif kind == "goal": names.append(text(raw.get("assist")))
        label = " / ".join(n for n in names if n)
        events.append({"kind": kind, "side": where, "minute": minute + "'", **({"player": label} if label else {})})
    events.sort(key=lambda e: [int(n) for n in re.findall(r"\d+", e["minute"])])
    found = {}
    for block in arr(row.get("statistics")):
        block = obj(block); where = side.get(obj(block.get("team")).get("id"))
        if not where: continue
        raw = {s.get("displayName"): s.get("value") for s in map(obj, arr(block.get("statistics")))}
        for name, key in STATS.items():
            n = whole(raw.get(name), 200)
            if n is not None: found.setdefault(key, {})[where] = n
        p = raw.get("Possession")
        if isinstance(p, (int, float)) and not isinstance(p, bool) and 0 <= p <= 1: found.setdefault("possession", {})[where] = round(p * 100)
        shots = [whole(raw.get(n), 200) for n in ("Shots on target", "Shots off target", "Blocked shots")]
        if None not in shots: found.setdefault("shots", {})[where] = sum(shots)
    order = ("possession", "shots", "onTarget", "corners", "fouls", "yellow", "red", "offsides")
    return dict(events=events[:100], stats=[{"key": k, **found[k]} for k in order if len(found.get(k, {})) == 2],
                stadium=text(obj(row.get("venue")).get("name")))

def lineups(data, m):
    """Confirmed starting elevens only."""
    data = obj(data)
    if not sides(data.get("homeTeam"), data.get("awayTeam"), m): return {}
    out = {}
    for side in ("home", "away"):
        players = []
        for p in (obj(p) for line in arr(obj(data.get(side + "Team")).get("initialLineup")) for p in arr(line)):
            name, number = text(p.get("name")), whole(p.get("number"), 999)
            if name: players.append({"name": name, **({"number": str(number)} if number is not None else {})})
        if len(players) == 11: out[side] = players
    return out

def has_tr(m): return m["home"]["id"] in TR or m["away"]["id"] in TR
