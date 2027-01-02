"""Official fixture fallbacks. Only published dates and kickoff times are emitted."""
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
import json
import re
import unicodedata
import urllib.request
from pathlib import Path

SNAPSHOT = Path(__file__).resolve().parent.parent / "data" / "official_fixtures.json"
TFF = "https://www.tff.org/Default.aspx?pageId=198"
TR_TEAMS = {
    "galatasaray": "Galatasaray", "fenerbahce": "Fenerbahçe", "besiktas": "Beşiktaş",
    "trabzonspor": "Trabzonspor", "basaksehir": "Başakşehir", "samsunspor": "Samsunspor",
    "eyupspor": "Eyüpspor", "goztepe": "Göztepe", "kasimpasa": "Kasımpaşa",
    "konyaspor": "Konyaspor", "rizespor": "Rizespor", "alanyaspor": "Alanyaspor",
    "gaziantep": "Gaziantep", "kocaelispor": "Kocaelispor", "genclerbirligi": "Gençlerbirliği",
    "amedspor": "Amedspor", "erzurumspor": "Erzurumspor", "corum-fk": "Çorum FK",
}
def norm(value):
    value = value.casefold().replace("ı", "i").replace("ø", "o").replace("ł", "l")
    return re.sub(r"[^a-z0-9]+", "-", "".join(c for c in unicodedata.normalize("NFKD", value) if not unicodedata.combining(c))).strip("-")

ALIASES = {
    "gaziantep-futbol-kulubu-a-s": "gaziantep", "gaziantep-fk": "gaziantep",
    "istanbul-basaksehir-fk": "basaksehir", "istanbul-basaksehir": "basaksehir", "basaksehir-fk": "basaksehir",
    "arca-corum-fk": "corum-fk", "corum": "corum-fk", "tumosan-konyaspor": "konyaspor",
    "caykur-rizespor": "rizespor", "caykur-rizespor-a-s": "rizespor", "corendon-alanyaspor": "alanyaspor",
    "amed-sportif-faaliyetler": "amedspor", "amed": "amedspor", "erzurumspor-fk": "erzurumspor",
    "atletico-madrid": "atletico-de-madrid", "atl-tico-madrid": "atletico-de-madrid",
    "bod-glimt": "bodo-glimt", "lillestr-m": "lillestrom",
}
def team_key(name):
    key = norm(name)
    return ALIASES.get(key, ALIASES.get(key.removesuffix("-a-s"), key.removesuffix("-a-s")))

class VisibleText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.hidden = 0
    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.hidden += 1
        elif not self.hidden and tag in ("br", "p", "div", "tr", "li", "h1", "h2", "h3", "section"):
            self.parts.append("\n")
        elif not self.hidden and tag in ("td", "th", "a", "span"):
            self.parts.append(" ")
    def handle_endtag(self, tag):
        if tag in ("script", "style") and self.hidden:
            self.hidden -= 1
        elif not self.hidden and tag in ("p", "div", "tr", "li", "h1", "h2", "h3", "section"):
            self.parts.append("\n")
        elif not self.hidden and tag in ("td", "th", "a", "span"):
            self.parts.append(" ")
    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)
    def text(self):
        return "".join(self.parts)

def fetch_html(url):
    req = urllib.request.Request(url, headers={"Accept": "text/html", "User-Agent": "MatchDial fixture updater/1.0"})
    with urllib.request.urlopen(req, timeout=15) as response:
        body = response.read(5_000_000)
        return body.decode(response.headers.get_content_charset() or "utf-8", errors="replace")

def visible(html):
    parser = VisibleText()
    parser.feed(html)
    return parser.text()

def parse_tff(html, round_number):
    text = " ".join(visible(html).split())
    rows = []
    pattern = r"(\d{2}\.\d{2}\.\d{4})\s+(\d{2}:\d{2})\s+([^\d]{2,100}?)\s*-\s*([^\d]{2,100}?)\s+Detaylar"
    for m in re.finditer(pattern, text, re.I):
        day, time, home, away = m.groups()
        h, a = team_key(home), team_key(away)
        if h not in TR_TEAMS or a not in TR_TEAMS or h == a:
            continue
        try:
            date = datetime.strptime(day, "%d.%m.%Y").date().isoformat()
        except ValueError:
            continue
        rows.append({"league":"super_lig","round":round_number,"date":date,"time":time,"home":TR_TEAMS[h],"away":TR_TEAMS[a],"zone":"TR"})
    return rows

def parse_uefa(html, league):
    text = visible(html)
    if not re.search(r"Kick-offs are 21:00 unless stated; all times CET", " ".join(text.split()), re.I):
        return []
    rows, day, round_number = [], None, None
    for raw in text.splitlines():
        line = " ".join(raw.split())
        round_match = re.fullmatch(r"Matchday\s+(\d+)", line, re.I)
        if round_match:
            round_number = int(round_match.group(1))
            day = None
        date_match = re.fullmatch(r"(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s+(\d{1,2} [A-Za-z]+ \d{4})", line)
        if date_match:
            try:
                day = datetime.strptime(date_match.group(1), "%d %B %Y").date().isoformat()
            except ValueError:
                day = None
        match = re.fullmatch(r"(.{1,55}?)\s+vs\s+(.{1,55}?)(?:\s*\((\d{2}:\d{2})\))?", line)
        if day and round_number and match:
            home, away, time = match.groups()
            rows.append({"league":league,"round":round_number,"date":day,"time":time or "21:00","home":home,"away":away,"zone":"CET"})
    return rows

def snapshot():
    return json.loads(SNAPSHOT.read_text(encoding="utf-8"))

def fetch_official(now):
    data = snapshot()
    result = []
    try:
        html = fetch_html(TFF)
        header = re.search(r"(\d{1,2})\s*\.\s*Hafta", " ".join(visible(html).split()), re.I)
        if header:
            current = int(header.group(1))
            for week in range(max(1, current-1), min(34, current+5)+1):
                try:
                    result.extend(parse_tff(fetch_html(f"{TFF}&hafta={week}"), week))
                except Exception as exc:
                    print(f"TFF hafta {week}: {exc}")
                    break
        else:
            print("TFF: hafta bulunamadı; mevcut resmi kayıt korunacak.")
    except Exception as exc:
        print(f"TFF: {exc}")
    # UEFA publishes dates and default CET kickoff in its season article.
    for league in ("champions_league","europa_league"):
        try:
            result.extend(parse_uefa(fetch_html(data["sources"][league]), league))
        except Exception as exc:
            print(f"UEFA {league}: {exc}")
    return result, data["fixtures"]

def make_match(row, short_code, apply_channel, overrides):
    dt = datetime.fromisoformat(row["date"] + "T" + row["time"])
    # Article explicitly states CET; TFF publishes Türkiye local time.
    offset = 3 if row["zone"] == "TR" else 1
    utc = dt.replace(tzinfo=timezone(timedelta(hours=offset))).astimezone(timezone.utc)
    h, a = team_key(row["home"]), team_key(row["away"])
    def team(name, key):
        return {"id":key,"name":TR_TEAMS.get(key,name),"shortName":short_code(TR_TEAMS.get(key,name)),"country":"TR" if key in TR_TEAMS else "EU"}
    return apply_channel({"id":f"official-{row['league']}-{row['round']}-{h}-{a}","sport":"football","league":row["league"],"matchday":f"Hafta {row['round']}","homeTeam":team(row["home"],h),"awayTeam":team(row["away"],a),"kickoffUTC":utc.strftime("%Y-%m-%dT%H:%M:%SZ"),"status":"scheduled","stadium":None},overrides)

def parse_tff_standings(html):
    """Accept a complete official overall table only, never a partial/mixed table."""
    text = " ".join(visible(html).split())
    header = re.search(r"\bO\s+G\s+B\s+M\s+A\s+Y\s+AV\s+P\b", text)
    if not header:
        return {}
    rows = {}
    pattern = r"(\d{1,2})\s*\.\s*([^\d]{2,100}?)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(-?\d+)\s+(\d+)"
    for m in re.finditer(pattern, text[header.end():]):
        rank, name, played, wins, draws, losses, gf, ga, gd, points = m.groups()
        key = team_key(name)
        if key not in TR_TEAMS or key in rows:
            break
        rank, played, wins, draws, losses, gf, ga, gd, points = map(int, (rank, played, wins, draws, losses, gf, ga, gd, points))
        if rank != len(rows)+1 or played != wins+draws+losses or gf-ga != gd:
            return {}
        rows[key] = dict(teamId=key,name=TR_TEAMS[key],rank=rank,played=played,wins=wins,draws=draws,losses=losses,goalsFor=gf,goalsAgainst=ga,goalDiff=gd,points=points)
        if len(rows) == len(TR_TEAMS):
            return rows
    return {}

def parse_tff_results(html, week, now):
    text = " ".join(visible(html).split())
    pattern = r"(\d{2}\.\d{2}\.\d{4})\s+(\d{2}:\d{2})\s+([^\d]{2,100}?)\s+(\d+)\s*-\s*(\d+)\s+([^\d]{2,100}?)\s+Detaylar"
    results = {}
    for m in re.finditer(pattern,text,re.I):
        day, clock, home, hs, aws, away = m.groups()
        h,a=team_key(home),team_key(away)
        if h not in TR_TEAMS or a not in TR_TEAMS or h==a:
            continue
        try:
            dt=datetime.strptime(day+" "+clock,"%d.%m.%Y %H:%M").replace(tzinfo=timezone(timedelta(hours=3))).astimezone(timezone.utc)
        except ValueError:
            continue
        # TFF page does not identify live vs final: require a past match day
        # before using the published score as historical form.
        if dt+timedelta(hours=6)>now:
            continue
        mid=f"tff-{week}-{h}-{a}"
        results[mid]=(dt,h,a,int(hs),int(aws))
    return results

def fetch_tff_context(now):
    try:
        html=fetch_html(TFF)
        header=re.search(r"(\d{1,2})\s*\.\s*Hafta", " ".join(visible(html).split()), re.I)
        if not header:
            return {}, {}
        week=int(header.group(1))
        standings=parse_tff_standings(html)
        fixtures={}
        for w in range(max(1,week-6),min(week,34)+1):
            try:
                page=html if w==week else fetch_html(f"{TFF}&hafta={w}")
                fixtures.update(parse_tff_results(page,w,now))
                if not standings and w>=week-1:
                    standings=parse_tff_standings(page)
            except Exception as exc:
                print(f"TFF sonuç hafta {w}: {exc}")
        recent={}
        for mid,(dt,h,a,hs,aws) in fixtures.items():
            for tid,op,ts,os,venue in [(h,a,hs,aws,"home"),(a,h,aws,hs,"away")]:
                recent.setdefault(tid,[]).append(dict(id=mid,opponent=TR_TEAMS[op],homeAway=venue,teamScore=ts,opponentScore=os,result="W" if ts>os else "L" if ts<os else "D",kickoffUTC=dt.strftime("%Y-%m-%dT%H:%M:%SZ"),league="super_lig"))
        # Avoid replacing a complete stored form with a partial connection result.
        recent={k:sorted(v,key=lambda r:r["kickoffUTC"])[-5:] for k,v in recent.items() if len(v)>=5}
        return (recent if len(recent)==len(TR_TEAMS) else {}),standings
    except Exception as exc:
        print(f"TFF takım verisi: {exc}")
        return {}, {}
