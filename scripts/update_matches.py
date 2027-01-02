#!/usr/bin/env python3
"""MatchDial otomatik fikstür & yayın kanalı güncelleyici.

Harici paket gerektirmez (sadece Python standart kütüphanesi).
Kaynaklar lig bazında birleştirilir: API-Football, ESPN, TFF, UEFA, TheSportsDB,
football-data.org ve resmi fikstür anlık görüntüsü. Kesintilerde geçerli eski kayıtlar korunur.
"""

import http.client
import json
import time
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from official_fixtures import fetch_official, make_match, team_key, fetch_tff_context
from match_details import parse_summary

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "matches.json"
OVERRIDES_PATH = ROOT / "data" / "channel_overrides.json"
MANUAL_MATCHES_PATH = ROOT / "data" / "manual_matches.json"

DEFAULT_CHANNELS = {
    "super_lig": ("beIN Sports 1", False),
    "champions_league": ("TRT 1 / tabii spor", True),
    "europa_league": ("TRT 1 / tabii spor", False),
    "conference_league": ("tabii spor", False),
    "turkish_cup": ("ATV / A Spor", True),
    "super_cup": ("ATV", True),
}

INTERNATIONAL_LEAGUES = {"premier_league", "la_liga", "bundesliga", "serie_a", "ligue_1"}

THESPORTSDB_LEAGUES = {
    "super_lig": "4339",
    "champions_league": "4480",
    "europa_league": "4481",
    "conference_league": "5071",
    "turkish_cup": "4960",
    "premier_league": "4328",
    "la_liga": "4335",
    "bundesliga": "4331",
    "serie_a": "4332",
    "ligue_1": "4334",
}

API_FOOTBALL_LEAGUES = {
    "super_lig": 203,
    "champions_league": 2,
    "europa_league": 3,
    "conference_league": 848,
}

ESPN_LEAGUES = {
    "super_lig": "tur.1",
    "champions_league": "uefa.champions",
    "europa_league": "uefa.europa",
    "conference_league": "uefa.europa.conf",
    "premier_league": "eng.1",
    "la_liga": "esp.1",
    "bundesliga": "ger.1",
    "serie_a": "ita.1",
    "ligue_1": "fra.1",
}

TURKISH_TEAMS_KEYWORDS = (
    "galatasaray", "fenerbahçe", "fenerbahce", "beşiktaş", "besiktas",
    "trabzonspor", "başakşehir", "basaksehir", "samsunspor", "eyüpspor",
    "eyupspor", "göztepe", "goztepe", "kasımpaşa", "kasimpasa",
    "konyaspor", "rizespor", "alanyaspor", "gaziantep", "kocaelispor",
    "gençlerbirliği", "genclerbirligi", "amed", "erzurumspor", "çorum", "corum",
)

USER_AGENT = "MatchDial fixture updater/1.0"


def slugify(name: str) -> str:
    tr_map = str.maketrans("çğıöşüÇĞİÖŞÜ", "cgiosuCGIOSU")
    cleaned = name.translate(tr_map).lower()
    return re.sub(r"[^a-z0-9]+", "-", cleaned).strip("-") or "team"


def short_code(name: str, tla: str | None = None) -> str:
    if tla and len(tla.strip()) in (2, 3, 4):
        return tla.strip().upper()
    parts = [p for p in re.split(r"\s+", name.strip()) if p]
    if len(parts) == 1:
        return parts[0][:3].upper()
    return "".join(p[0] for p in parts[:3]).upper()


def is_turkish_team(name: str) -> bool:
    low = name.lower()
    return any(k in low for k in TURKISH_TEAMS_KEYWORDS)


def load_overrides() -> dict:
    if not OVERRIDES_PATH.exists():
        return {}
    try:
        return json.loads(OVERRIDES_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {}



def load_existing_data() -> dict:
    if not DATA_PATH.exists():
        return {}
    try:
        data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
        if not isinstance(data, dict): return {}
        # Internally use a single list; the on-disk legacy list remains compatible.
        extra = data.pop("internationalMatches", [])
        if isinstance(extra, list) and isinstance(data.get("matches"), list):
            data["matches"].extend(row for row in extra if isinstance(row, dict) and row.get("league") in INTERNATIONAL_LEAGUES)
        return data
    except Exception as exc:
        print(f"Mevcut matches.json okunamadı: {exc}", file=sys.stderr)
        return {}


def write_matches(data: dict):
    # Older iOS versions reject unknown league keys in matches.
    matches = data.get("matches", [])
    legacy = [m for m in matches if m.get("league") not in INTERNATIONAL_LEAGUES]
    international = [m for m in matches if m.get("league") in INTERNATIONAL_LEAGUES]
    if not legacy:
        raise ValueError("Legacy fixture snapshot must not be empty")
    output = {**data, "matches": legacy, "internationalMatches": international}
    DATA_PATH.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def load_manual_matches(overrides: dict) -> list[dict]:
    if not MANUAL_MATCHES_PATH.exists():
        return []
    try:
        data = json.loads(MANUAL_MATCHES_PATH.read_text(encoding="utf-8"))
        if isinstance(data, list):
            return [apply_channel(dict(m), overrides) for m in data if isinstance(m, dict)]
    except Exception as exc:
        print(f"manual_matches.json okunamadı: {exc}", file=sys.stderr)
    return []


def _has_turkish_team(match: dict) -> bool:
    return (
        match.get("homeTeam", {}).get("country") == "TR"
        or match.get("awayTeam", {}).get("country") == "TR"
    )


def apply_channel(match: dict, overrides: dict) -> dict:
    league = match.get("league", "super_lig")
    default_ch, default_free = DEFAULT_CHANNELS.get(league, ("Yayın bekleniyor", False))

    by_id = overrides.get("byMatchId") if isinstance(overrides.get("byMatchId"), dict) else {}
    by_pair = overrides.get("byTeamPair") if isinstance(overrides.get("byTeamPair"), dict) else {}
    league_defaults = overrides.get("leagueDefaults") if isinstance(overrides.get("leagueDefaults"), dict) else {}

    has_tr = _has_turkish_team(match)
    if has_tr and league in ("champions_league", "europa_league", "conference_league"):
        tr_rule = league_defaults.get(f"{league}_tr")
        if isinstance(tr_rule, dict):
            default_ch = tr_rule.get("channel", default_ch)
            default_free = bool(tr_rule.get("isFreeToAir", default_free))
        elif league in ("champions_league", "europa_league"):
            default_ch, default_free = "TRT 1", True
    elif isinstance(league_defaults.get(league), dict):
        ld = league_defaults[league]
        default_ch = ld.get("channel", default_ch)
        default_free = bool(ld.get("isFreeToAir", default_free))
    elif league in ("champions_league", "europa_league", "conference_league") and not has_tr:
        default_ch, default_free = "tabii spor", False

    match_id = match.get("id", "")
    key_pair = f"{match['homeTeam']['id']}-{match['awayTeam']['id']}"
    rev_pair = f"{match['awayTeam']['id']}-{match['homeTeam']['id']}"

    ov = (
        by_id.get(match_id)
        or overrides.get(match_id)
        or by_pair.get(key_pair)
        or overrides.get(key_pair)
        or by_pair.get(rev_pair)
    )
    if isinstance(ov, dict) and "channel" in ov:
        match["channel"] = ov.get("channel", default_ch)
        match["isFreeToAir"] = bool(ov.get("isFreeToAir", default_free))
    else:
        match["channel"] = match.get("channel") or default_ch
        match["isFreeToAir"] = bool(match.get("isFreeToAir", default_free))
    st_low = (match.get("status") or "scheduled").lower()
    if not match.get("statusLabel"):
        match["statusLabel"] = "CANLI" if st_low == "live" else ("MS" if st_low == "finished" else "Planlı")
    return match


def _parse_iso(value: str) -> datetime | None:
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def filter_and_dedupe(matches: list[dict], now: datetime | None = None) -> list[dict]:
    """Inputs are in source-priority order; keep one fixture per league/team pair/date window."""
    now = now or datetime.now(timezone.utc)
    cleaned: list[dict] = []
    by_pair: dict[tuple[str, str, str], list[tuple[datetime, int]]] = {}
    for raw in matches:
        dt = _parse_iso(raw.get("kickoffUTC", ""))
        if dt is None or dt.tzinfo is None:
            continue
        dt = dt.astimezone(timezone.utc)
        st = (raw.get("status") or "scheduled").lower()
        cutoff = now - timedelta(hours=18 if st == "finished" else 4 if st == "live" else 2)
        if dt < cutoff or dt > now + timedelta(days=60):
            continue
        h, a = raw.get("homeTeam", {}), raw.get("awayTeam", {})
        if not h.get("name") or not a.get("name"):
            continue
        key = (raw.get("league", ""), team_key(h["name"]), team_key(a["name"]))
        if key[1] == key[2]:
            continue
        prior = next((i for date, i in by_pair.get(key, []) if abs((date-dt).total_seconds()) <= 7*86400), None)
        if prior is not None:
            old = cleaned[prior]
            # A result/live score from another source must not be overwritten by a schedule listing.
            old_observed = _parse_iso(old.get("scoreUpdatedAt") or "")
            new_observed = _parse_iso(raw.get("scoreUpdatedAt") or "")
            if st in ("live", "finished") and (old.get("status") == "scheduled" or (new_observed and (not old_observed or new_observed > old_observed) and old.get("status") != "finished")):
                cleaned[prior] = {**old, **raw, "id":old["id"]}
            continue
        item = dict(raw)
        item["kickoffUTC"] = dt.strftime("%Y-%m-%dT%H:%M:%SZ")
        by_pair.setdefault(key, []).append((dt, len(cleaned)))
        cleaned.append(item)
    return sorted(cleaned, key=lambda m: m["kickoffUTC"])


def http_get_json(url: str, headers: dict | None = None, retries: int = 2) -> dict:
    hdrs = {"Accept": "application/json", "User-Agent": USER_AGENT}
    if headers:
        hdrs.update(headers)
    req = urllib.request.Request(url, headers=hdrs)
    last_exc: Exception | None = None
    for attempt in range(retries + 1):
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError, json.JSONDecodeError) as exc:
            if isinstance(exc, urllib.error.HTTPError) and exc.code in (401, 403, 429):
                raise
            last_exc = exc
            if attempt < retries:
                time.sleep(0.8 * (attempt + 1))
                continue
            raise
    if last_exc:
        raise last_exc
    return {}


def _parse_espn_events(payload: dict, league_key: str, overrides: dict) -> list[dict]:
    results = []
    for ev in payload.get("events") or []:
        comps = ev.get("competitions") or []
        if not comps:
            continue
        comp = comps[0]
        competitors = comp.get("competitors") or []
        home = next((c for c in competitors if c.get("homeAway") == "home"), None)
        away = next((c for c in competitors if c.get("homeAway") == "away"), None)
        if not (home and away):
            continue

        h_team = home.get("team") or {}
        a_team = away.get("team") or {}
        home_name = (h_team.get("shortDisplayName") or h_team.get("displayName") or "").strip()
        away_name = (a_team.get("shortDisplayName") or a_team.get("displayName") or "").strip()
        kickoff = (ev.get("date") or "").strip()
        if not (home_name and away_name and kickoff) or not re.fullmatch(r"\d{1,20}",str(ev.get("id",""))):
            continue
        if kickoff.endswith("Z") and len(kickoff) == 17:
            kickoff = kickoff[:-1] + ":00Z"

        st = ((comp.get("status") or {}).get("type") or {})
        st_state = (st.get("state") or "pre").lower()
        match_status = "live" if st_state == "in" else ("finished" if st_state == "post" else "scheduled")
        if any(word in str(st.get("name", "")).lower() for word in ("postponed", "canceled", "cancelled", "abandoned")):
            continue
        display_clock = (comp.get("status") or {}).get("displayClock")
        def _to_int(val):
            try:
                return int(val) if val is not None and str(val).strip() != "" else None
            except (ValueError, TypeError):
                return None
        home_score = _to_int(home.get("score")) if match_status != "scheduled" else None
        away_score = _to_int(away.get("score")) if match_status != "scheduled" else None

        status_label = "CANLI" if match_status == "live" else ("MS" if match_status == "finished" else "Planlı")
        score_text = f"{home_score}-{away_score}" if (home_score is not None and away_score is not None) else None
        live_minute = display_clock if match_status == "live" else None

        item = {
            "id": f"espn-{ev.get('id')}",
            "sport": "football",
            "league": league_key,
            "matchday": None,
            "homeTeam": {
                "id": slugify(home_name),
                "name": home_name,
                "shortName": short_code(home_name, h_team.get("abbreviation")),
                "country": "TR" if is_turkish_team(h_team.get("displayName") or home_name) else "EU",
            },
            "awayTeam": {
                "id": slugify(away_name),
                "name": away_name,
                "shortName": short_code(away_name, a_team.get("abbreviation")),
                "country": "TR" if is_turkish_team(a_team.get("displayName") or away_name) else "EU",
            },
            "kickoffUTC": kickoff,
            "stadium": (comp.get("venue") or {}).get("fullName"),
            "status": match_status,
            "statusLabel": status_label,
            "homeScore": home_score,
            "awayScore": away_score,
            "scoreText": score_text,
            "displayClock": live_minute,
            "liveMinute": live_minute,
            **({"scoreUpdatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "scoreSource": "ESPN"} if match_status in ("live", "finished") else {}),
        }
        results.append(apply_channel(item, overrides))
    return results


def fetch_espn_fixtures(overrides: dict) -> list[dict]:
    matches: list[dict] = []
    now = datetime.now(timezone.utc)
    today_iso = now.strftime("%Y-%m-%d")

    for league_key, slug in ESPN_LEAGUES.items():
        dates_to_check: list[str] = []
        base_url = f"https://site.api.espn.com/apis/site/v2/sports/soccer/{slug}/scoreboard"
        if league_key in INTERNATIONAL_LEAGUES:
            # One day per request, up to 14 days on the existing no-key provider.
            # This also covers midweek fixtures and does not assume a weekend schedule.
            dates_to_check = [(now + timedelta(days=d)).strftime("%Y%m%d") for d in range(14)]
        elif league_key == "super_lig":
            try:
                base_payload = http_get_json(base_url)
                cal = (base_payload.get("leagues") or [{}])[0].get("calendar") or []
                upcoming_dates = [
                    c[:10].replace("-", "")
                    for c in cal
                    if isinstance(c, str) and c[:10] >= today_iso
                ]
                dates_to_check = upcoming_dates[:40]
            except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError, json.JSONDecodeError) as exc:
                print(f"ESPN takvim hatası ({league_key}): {exc}", file=sys.stderr)
                if isinstance(exc, urllib.error.HTTPError) and exc.code in (401, 403, 429):
                    return matches
            if not dates_to_check:
                dates_to_check = [(now + timedelta(days=d)).strftime("%Y%m%d") for d in range(0, 31)]
        elif league_key == "champions_league":
            dates_to_check = [
                (now + timedelta(days=d)).strftime("%Y%m%d")
                for d in range(0, 60)
                if (now + timedelta(days=d)).weekday() in (1, 2)
            ]
        else:
            dates_to_check = [
                (now + timedelta(days=d)).strftime("%Y%m%d")
                for d in range(0, 60)
                if (now + timedelta(days=d)).weekday() == 3
            ]

        league_matches: list[dict] = []
        for ds in dates_to_check:
            try:
                payload = http_get_json(f"{base_url}?dates={ds}", retries=0 if league_key in INTERNATIONAL_LEAGUES else 2)
                league_matches.extend(_parse_espn_events(payload, league_key, overrides))
            except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError, json.JSONDecodeError) as exc:
                print(f"ESPN hatası ({league_key}/{ds}): {exc}", file=sys.stderr)
                if isinstance(exc, urllib.error.HTTPError) and exc.code in (401, 403, 429):
                    return matches + league_matches

        print(f"ESPN ({league_key}): {len(league_matches)} maç alındı.")
        matches.extend(league_matches)
    return matches


def fetch_espn_recent_results(overrides: dict) -> dict[str, list[dict]]:
    """Son 14 Süper Lig maç gününden takımların gerçek son 5 maç sonuçlarını derler."""
    base_url = "https://site.api.espn.com/apis/site/v2/sports/soccer/tur.1/scoreboard"
    today_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    try:
        base_payload = http_get_json(base_url)
    except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError, json.JSONDecodeError) as exc:
        print(f"ESPN geçmiş takvim hatası: {exc}", file=sys.stderr)
        return {}

    cal = (base_payload.get("leagues") or [{}])[0].get("calendar") or []
    past_dates = [
        c[:10].replace("-", "")
        for c in cal
        if isinstance(c, str) and c[:10] < today_iso
    ][-14:]

    by_team: dict[str, list[dict]] = {}
    seen_match_ids: set[str] = set()
    for ds in past_dates:
        try:
            payload = http_get_json(f"{base_url}?dates={ds}")
        except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError, json.JSONDecodeError):
            continue
        for m in _parse_espn_events(payload, "super_lig", overrides):
            if m.get("status") != "finished":
                continue
            mid = m.get("id", "")
            if mid in seen_match_ids:
                continue
            seen_match_ids.add(mid)
            hs = m.get("homeScore")
            as_ = m.get("awayScore")
            if hs is None or as_ is None:
                continue
            h_id = m["homeTeam"]["id"]
            a_id = m["awayTeam"]["id"]
            h_res = "W" if hs > as_ else ("L" if hs < as_ else "D")
            a_res = "W" if as_ > hs else ("L" if as_ < hs else "D")
            by_team.setdefault(h_id, []).append({
                "id": mid,
                "opponent": m["awayTeam"]["name"],
                "homeAway": "home",
                "teamScore": hs,
                "opponentScore": as_,
                "result": h_res,
                "kickoffUTC": m["kickoffUTC"],
                "league": m["league"],
            })
            by_team.setdefault(a_id, []).append({
                "id": mid,
                "opponent": m["homeTeam"]["name"],
                "homeAway": "away",
                "teamScore": as_,
                "opponentScore": hs,
                "result": a_res,
                "kickoffUTC": m["kickoffUTC"],
                "league": m["league"],
            })

    trimmed: dict[str, list[dict]] = {}
    for tid, items in by_team.items():
        items.sort(key=lambda x: x.get("kickoffUTC", ""))
        trimmed[tid] = items[-5:]
    print(f"ESPN son 5 maç formu: {len(trimmed)} takım için derlendi.")
    return trimmed



def fetch_espn_standings() -> dict[str, dict]:
    """ESPN Süper Lig puan durumunu (sıra, puan, O/G/B/M, averaj) alır."""
    url = "https://site.api.espn.com/apis/v2/sports/soccer/tur.1/standings"
    try:
        payload = http_get_json(url)
    except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError, json.JSONDecodeError) as exc:
        print(f"ESPN puan durumu hatası: {exc}", file=sys.stderr)
        return {}

    children = payload.get("children") or []
    if not children:
        return {}
    entries = (children[0].get("standings") or {}).get("entries") or []

    def _stat_int(stats_map: dict, key: str, default: int = 0) -> int:
        val = stats_map.get(key)
        if val is None or val == "":
            return default
        try:
            return int(float(str(val).replace("+", "").strip()))
        except (ValueError, TypeError):
            return default

    standings: dict[str, dict] = {}
    rows: list[tuple[int, str, dict]] = []
    for entry in entries:
        team = entry.get("team") or {}
        name = (team.get("shortDisplayName") or team.get("displayName") or "").strip()
        if not name:
            continue
        tid = slugify(name)
        stats_map = {
            s.get("name"): (s.get("displayValue") if s.get("displayValue") is not None else s.get("value"))
            for s in (entry.get("stats") or [])
            if isinstance(s, dict) and s.get("name")
        }
        rank = _stat_int(stats_map, "rank", 0)
        row = {
            "teamId": tid,
            "name": name,
            "rank": rank,
            "played": _stat_int(stats_map, "gamesPlayed"),
            "wins": _stat_int(stats_map, "wins"),
            "draws": _stat_int(stats_map, "ties"),
            "losses": _stat_int(stats_map, "losses"),
            "points": _stat_int(stats_map, "points"),
            "goalsFor": _stat_int(stats_map, "pointsFor"),
            "goalsAgainst": _stat_int(stats_map, "pointsAgainst"),
            "goalDiff": _stat_int(stats_map, "pointDifferential"),
        }
        rows.append((rank or 999, tid, row))

    for _, tid, row in sorted(rows, key=lambda x: (x[0], -x[2]["points"], -x[2]["goalDiff"])):
        standings[tid] = row

    print(f"ESPN puan durumu: {len(standings)} takım alındı.")
    return standings


def fetch_thesportsdb_league(league_key: str, league_id: str, overrides: dict) -> list[dict]:
    url = f"https://www.thesportsdb.com/api/v1/json/123/eventsnextleague.php?id={league_id}"
    try:
        payload = http_get_json(url)
    except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError, json.JSONDecodeError) as exc:
        print(f"TheSportsDB hatası ({league_key}): {exc}", file=sys.stderr)
        return []

    matches = []
    for ev in (payload.get("events") or [])[:15]:
        home_name = (ev.get("strHomeTeam") or "").strip()
        away_name = (ev.get("strAwayTeam") or "").strip()
        date_str = (ev.get("dateEvent") or "").strip()
        time_str = (ev.get("strTime") or "").strip()[:8]
        if not (home_name and away_name and date_str and time_str) or not re.fullmatch(r"\d{1,20}",str(ev.get("idEvent",""))):
            continue
        if len(time_str) == 5:
            time_str = f"{time_str}:00"
        kickoff = f"{date_str}T{time_str}Z"
        item = {
            "id": f"tsdb-{ev.get('idEvent')}",
            "sport": "football",
            "league": league_key,
            "matchday": f"Hafta {ev.get('intRound')}" if ev.get("intRound") else None,
            "homeTeam": {
                "id": slugify(home_name),
                "name": home_name,
                "shortName": short_code(home_name),
                "country": "TR" if is_turkish_team(home_name) else "EU",
            },
            "awayTeam": {
                "id": slugify(away_name),
                "name": away_name,
                "shortName": short_code(away_name),
                "country": "TR" if is_turkish_team(away_name) else "EU",
            },
            "kickoffUTC": kickoff,
            "stadium": ev.get("strVenue") or None,
            "status": "scheduled",
        }
        matches.append(apply_channel(item, overrides))
    return matches


def fetch_thesportsdb(overrides: dict) -> list[dict]:
    matches = []
    for league_key, league_id in THESPORTSDB_LEAGUES.items():
        matches.extend(fetch_thesportsdb_league(league_key, league_id, overrides))
    return matches


def _api_football_call(url: str, headers: dict, label: str) -> list[dict]:
    try:
        payload = http_get_json(url, headers=headers)
    except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError, json.JSONDecodeError) as exc:
        print(f"API-Football ağ hatası ({label}): {exc}")
        return []

    errors = payload.get("errors")
    if errors:
        print(f"API-Football yanıt hatası ({label}): {json.dumps(errors, ensure_ascii=False)}")
    rows = payload.get("response") or []
    print(f"API-Football ({label}): {len(rows)} maç döndü.")
    return rows


def parse_api_football_rows(rows, league_key, overrides):
    matches = []
    for row in rows:
        fix = row.get("fixture") or {}
        teams = row.get("teams") or {}
        league = row.get("league") or {}
        home_name = (teams.get("home") or {}).get("name") or "Home"
        away_name = (teams.get("away") or {}).get("name") or "Away"
        kickoff = fix.get("date")
        if not kickoff:
            continue
        state = (fix.get("status") or {}).get("short")
        if state not in ("NS", "1H", "HT", "2H", "ET", "BT", "P", "LIVE", "FT", "AET", "PEN"):
            continue
        status = "finished" if state in ("FT", "AET", "PEN") else "scheduled" if state == "NS" else "live"
        goals = row.get("goals") or {}
        elapsed = (fix.get("status") or {}).get("elapsed")
        item = {
            "id": f"apifb-{fix.get('id')}",
            "sport": "football",
            "league": league_key,
            "matchday": league.get("round"),
            "homeTeam": {
                "id": slugify(home_name),
                "name": home_name,
                "shortName": short_code(home_name),
                "country": "TR" if is_turkish_team(home_name) else "EU",
            },
            "awayTeam": {
                "id": slugify(away_name),
                "name": away_name,
                "shortName": short_code(away_name),
                "country": "TR" if is_turkish_team(away_name) else "EU",
            },
            "kickoffUTC": kickoff,
            "stadium": (fix.get("venue") or {}).get("name"),
            "status": status,
            **({"homeScore": goals.get("home"), "awayScore": goals.get("away"), "displayClock": str(elapsed)+"′" if isinstance(elapsed,int) and status=="live" else None, "scoreUpdatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "scoreSource": "API-Football"} if status in ("live","finished") else {}),
        }
        matches.append(apply_channel(item, overrides))
    return matches


def fetch_api_football(api_key: str, overrides: dict) -> list[dict]:
    matches = []
    headers = {"x-apisports-key": api_key, "Accept": "application/json"}
    now = datetime.now(timezone.utc)
    season = now.year if now.month >= 7 else now.year - 1
    date_from = (now - timedelta(days=1)).strftime("%Y-%m-%d")
    date_to = (now + timedelta(days=30)).strftime("%Y-%m-%d")

    for league_key, league_id in API_FOOTBALL_LEAGUES.items():
        url_next = f"https://v3.football.api-sports.io/fixtures?league={league_id}&season={season}&from={date_from}&to={date_to}"
        rows = _api_football_call(url_next, headers, f"{league_key}/next")

        matches.extend(parse_api_football_rows(rows, league_key, overrides))
    return matches


def fetch_football_data_cl(api_key: str, overrides: dict, competition="CL", league="champions_league") -> list[dict]:
    url = f"https://api.football-data.org/v4/competitions/{competition}/matches?status=SCHEDULED,TIMED"
    payload = http_get_json(url, headers={"X-Auth-Token": api_key, "Accept": "application/json"})
    matches = []
    for raw in (payload.get("matches") or [])[:20]:
        home = raw.get("homeTeam") or {}
        away = raw.get("awayTeam") or {}
        home_name = home.get("shortName") or home.get("name") or "Home"
        away_name = away.get("shortName") or away.get("name") or "Away"
        kickoff = raw.get("utcDate")
        if not kickoff:
            continue
        item = {
            "id": f"fd-{competition.lower()}-{raw.get('id')}",
            "sport": "football",
            "league": league,
            "matchday": f"MD {raw.get('matchday')}" if raw.get("matchday") else None,
            "homeTeam": {
                "id": slugify(home_name),
                "name": home_name,
                "shortName": short_code(home_name, home.get("tla")),
                "country": "TR" if is_turkish_team(home_name) else "EU",
            },
            "awayTeam": {
                "id": slugify(away_name),
                "name": away_name,
                "shortName": short_code(away_name, away.get("tla")),
                "country": "TR" if is_turkish_team(away_name) else "EU",
            },
            "kickoffUTC": kickoff,
            "stadium": raw.get("venue"),
            "status": "scheduled",
        }
        matches.append(apply_channel(item, overrides))
    return matches


def main() -> int:
    overrides = load_overrides()
    api_fb_key = os.environ.get("API_FOOTBALL_KEY", "").strip()
    fd_key = os.environ.get("FOOTBALL_DATA_API_KEY", "").strip()

    now = datetime.now(timezone.utc)
    existing_data = load_existing_data()
    existing_matches = existing_data.get("matches") if isinstance(existing_data.get("matches"), list) else []
    existing_recent = existing_data.get("recentResults") if isinstance(existing_data.get("recentResults"), dict) else {}
    existing_standings = existing_data.get("standings") if isinstance(existing_data.get("standings"), dict) else {}
    matches: list[dict] = []
    sources: list[str] = []

    def add(label, values):
        if values:
            matches.extend(values)
            sources.append(label)
            print(f"{label}: {len(values)} kayıt")

    add("Manuel kupa", load_manual_matches(overrides))
    if api_fb_key:
        add("API-Football", fetch_api_football(api_fb_key, overrides))
    add("ESPN", fetch_espn_fixtures(overrides))
    official_rows, fallback_rows = fetch_official(now)
    add("TFF/UEFA resmi fikstür", [make_match(row, short_code, apply_channel, overrides) for row in official_rows])
    if fd_key:
        try:
            add("football-data.org", fetch_football_data_cl(fd_key, overrides))
        except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError, json.JSONDecodeError) as exc:
            print(f"football-data.org hatası: {exc}", file=sys.stderr)
    add("TheSportsDB", fetch_thesportsdb(overrides))
    if fd_key:
        for league, code in {"premier_league":"PL","la_liga":"PD","bundesliga":"BL1","serie_a":"SA","ligue_1":"FL1"}.items():
            if any(m.get("league")==league for m in matches):continue
            try:
                add("football-data.org", fetch_football_data_cl(fd_key, overrides, code, league))
            except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError, json.JSONDecodeError) as exc:
                print(f"Ek lig kaynağı erişilemedi ({league}): {type(exc).__name__}", file=sys.stderr)
                if isinstance(exc,urllib.error.HTTPError) and exc.code in (401,403,429):break
    # Verified snapshot is lower priority than any fresh source. Keep prior upcoming records
    # even when a provider returns a partial feed. Expired entries are removed.
    add("Önceki geçerli kayıtlar", existing_matches)
    add("Doğrulanmış resmi fikstür (2027-01-02)", [make_match(row, short_code, apply_channel, overrides) for row in fallback_rows])
    matches = filter_and_dedupe(matches, now)
    # Keep details across a full refresh only for the same exact fixture identity.
    prior_details = {m["id"]:m for m in existing_matches if isinstance(m.get("details"),dict)}
    for m in matches:
        old=prior_details.get(m["id"])
        if old and old.get("league")==m.get("league") and old.get("kickoffUTC")==m.get("kickoffUTC") and all(team_key(old[side]["name"])==team_key(m[side]["name"]) for side in ("homeTeam","awayTeam")):
            m["details"]=old["details"]
    if not any(m.get("league") not in INTERNATIONAL_LEAGUES for m in matches):
        print("Güncel maç alınamadı; mevcut data/matches.json korundu.", file=sys.stderr)
        return 1
    source_note = " + ".join(sources)
    for league in sorted({m["league"] for m in matches}):
        print(f"Fikstür kapsamı {league}: {sum(m['league']==league for m in matches)}")

    recent_results = fetch_espn_recent_results(overrides)
    standings = fetch_espn_standings()
    context_source = "ESPN"
    context_as_of = now.date().isoformat()
    if not recent_results or not standings:
        tff_recent, tff_standings = fetch_tff_context(now)
        recent_results = tff_recent or recent_results
        standings = tff_standings or standings
        if tff_recent or tff_standings:
            context_source = "TFF" if tff_recent and tff_standings else "TFF / ESPN"
    if not recent_results or not standings:
        fallback = json.loads((ROOT/"data"/"team_context.json").read_text(encoding="utf-8"))
        valid = fallback.get("season") == "2026-2027"
        recent_results = recent_results or existing_recent or (fallback.get("recentResults",{}) if valid else {})
        standings = standings or existing_standings or (fallback.get("standings",{}) if valid else {})
        context_source = existing_data.get("contextSource") or fallback.get("source","TFF")
        context_as_of = existing_data.get("contextAsOf") or fallback.get("asOf")
    
    updated = {
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "season": "2026-2027",
        "sourceNote": source_note,
        "matches": matches,
        "recentResults": recent_results,
        "standings": standings,
        "contextAsOf": context_as_of,
        "contextSource": context_source,
    }
    write_matches(updated)
    print(f"Güncellendi: {len(matches)} gerçek maç ({source_note}).")
    return 0


def refresh_live_only():
    """15-minute scheduled score refresh: no network requests outside known match windows.
    API-Football uses at most one date request per scheduled run; no key is exposed to clients.
    """
    now = datetime.now(timezone.utc)
    data = load_existing_data()
    matches = data.get("matches", [])
    def active(m):
        kickoff = _parse_iso(m.get("kickoffUTC") or "")
        return kickoff is not None and kickoff.tzinfo is not None and (m.get("status")!="finished" or (m.get("details") or {}).get("state")!="finished") and now-timedelta(hours=4)<=kickoff<=now+timedelta(minutes=60)
    candidates = [m for m in matches if active(m)]
    if not candidates:
        print("Maç penceresinde aktif fikstür yok; skor sorgusu yapılmadı.")
        return 0
    overrides = load_overrides()
    fresh = []
    api_key = os.environ.get("API_FOOTBALL_KEY", "").strip()
    if api_key and any(m.get("status")!="finished" and _parse_iso(m["kickoffUTC"])<=now+timedelta(minutes=15) for m in candidates):
        date = now.strftime("%Y-%m-%d")
        rows = _api_football_call(f"https://v3.football.api-sports.io/fixtures?date={date}", {"x-apisports-key":api_key,"Accept":"application/json"}, "live-date")
        for league_key,league_id in API_FOOTBALL_LEAGUES.items():
            fresh.extend(parse_api_football_rows([r for r in rows if (r.get("league") or {}).get("id")==league_id],league_key,overrides))
    keys = {(m.get("league"),_parse_iso(m["kickoffUTC"]).astimezone(timezone.utc).strftime("%Y%m%d")) for m in candidates}
    for league, day in sorted(keys):
        slug = ESPN_LEAGUES.get(league)
        if not slug:
            continue
        try:
            fresh.extend(_parse_espn_events(http_get_json(f"https://site.api.espn.com/apis/site/v2/sports/soccer/{slug}/scoreboard?dates={day}",retries=0),league,overrides))
        except (urllib.error.URLError,http.client.HTTPException,TimeoutError,OSError,json.JSONDecodeError) as exc:
            print(f"Skor kaynağı erişilemedi ({league}): {exc}",file=sys.stderr)
    changed=0
    # Limit extra summary calls per run; never request outside known match windows.
    summary_budget=12
    for m in sorted(candidates,key=lambda m:((m.get("details") or {}).get("observedAt",""),m["kickoffUTC"])):
        kickoff=_parse_iso(m["kickoffUTC"])
        def same_fixture(row):
            date=_parse_iso(row.get("kickoffUTC") or "")
            return (row.get("league")==m.get("league") and date and date.tzinfo and abs((date-kickoff).total_seconds())<=6*3600 and
                team_key(row["homeTeam"]["name"])==team_key(m["homeTeam"]["name"]) and
                team_key(row["awayTeam"]["name"])==team_key(m["awayTeam"]["name"]))
        observed=next((r for r in fresh if same_fixture(r) and r.get("status") in ("live","finished") and r.get("scoreUpdatedAt")),None)
        if observed and m.get("status")!="finished":
            for k in ("status","statusLabel","homeScore","awayScore","displayClock","scoreUpdatedAt","scoreSource"):
                m[k]=observed.get(k)
            changed+=1
        espn=next((r for r in fresh if same_fixture(r) and re.fullmatch(r"espn-\d{1,20}",r.get("id",""))),None)
        if espn and summary_budget:
            summary_budget-=1
            eid=espn["id"][5:]
            try:
                summary=http_get_json(f"https://site.api.espn.com/apis/site/v2/sports/soccer/{ESPN_LEAGUES[m['league']]}/summary?event={eid}",retries=0)
                details=parse_summary(summary,m,eid,datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))
                if details and not ((m.get("details") or {}).get("state")=="finished" and details["state"]!="finished") and not (m.get("status")=="finished" and details["state"]!="finished"):
                    m["details"]=details;changed+=1
            except (urllib.error.URLError,http.client.HTTPException,TimeoutError,OSError,json.JSONDecodeError) as exc:
                print(f"Maç detayları erişilemedi ({m['league']}): {type(exc).__name__}",file=sys.stderr)
                if isinstance(exc,urllib.error.HTTPError) and exc.code in (401,403,429):summary_budget=0
    if changed:
        data["updatedAt"]=now.strftime("%Y-%m-%dT%H:%M:%SZ")
        write_matches(data)
    print(f"Doğrulanmış skor güncellemeleri: {changed}")
    return 0

if __name__ == "__main__":
    raise SystemExit(refresh_live_only() if "--live-only" in sys.argv else main())

