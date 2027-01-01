#!/usr/bin/env python3
"""MatchDial otomatik fikstür & yayın kanalı güncelleyici.

Harici paket gerektirmez (sadece Python standart kütüphanesi).
Veri önceliği (tümü ücretsiz):
1. API_FOOTBALL_KEY varsa -> API-Football (ücretsiz planda 2026-2027 kısıtlıysa otomatik atlanır)
2. ESPN açık fikstür JSON API -> Süper Lig + UCL + UEL + UECL (anahtar gerekmez, güncel 2026-2027)
3. TheSportsDB Türkiye Kupası (4960) -> Ziraat Türkiye Kupası maçları ESPN listesine eklenir
4. Opsiyonel data/manual_matches.json -> Süper Kupa gibi özel kupa maçları korunarak eklenir
5. FOOTBALL_DATA_API_KEY varsa -> football-data.org (Şampiyonlar Ligi)
6. Hiçbiri veri döndürmezse -> TheSportsDB ücretsiz açık uç noktası (yedek)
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

THESPORTSDB_LEAGUES = {
    "super_lig": "4339",
    "champions_league": "4480",
    "europa_league": "4481",
    "conference_league": "5071",
    "turkish_cup": "4960",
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
}

TURKISH_TEAMS_KEYWORDS = (
    "galatasaray", "fenerbahçe", "fenerbahce", "beşiktaş", "besiktas",
    "trabzonspor", "başakşehir", "basaksehir", "samsunspor", "eyüpspor",
    "eyupspor", "göztepe", "goztepe", "kasımpaşa", "kasimpasa",
    "konyaspor", "rizespor", "alanyaspor", "gaziantep", "kocaelispor",
    "gençlerbirliği", "genclerbirligi", "amed", "erzurumspor", "çorum", "corum",
)

USER_AGENT = "Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)"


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
        return data if isinstance(data, dict) else {}
    except Exception as exc:
        print(f"Mevcut matches.json okunamadı: {exc}", file=sys.stderr)
        return {}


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


def filter_and_dedupe(matches: list[dict]) -> list[dict]:
    now_ts = datetime.now(timezone.utc).timestamp()
    cutoff = now_ts - 2 * 3600
    recent_finished_cutoff = now_ts - 18 * 3600
    seen: set[tuple[str, str, str]] = set()
    cleaned: list[dict] = []
    for m in sorted(matches, key=lambda x: x.get("kickoffUTC", "")):
        dt = _parse_iso(m.get("kickoffUTC", ""))
        st = (m.get("status") or "scheduled").lower()
        if dt:
            ts = dt.timestamp()
            if st == "live":
                pass
            elif st == "finished" and ts >= recent_finished_cutoff:
                pass
            elif ts < cutoff:
                continue
        sig = (
            m.get("homeTeam", {}).get("id", ""),
            m.get("awayTeam", {}).get("id", ""),
            m.get("kickoffUTC", "")[:13],
        )
        if sig in seen:
            continue
        seen.add(sig)
        cleaned.append(m)
    return cleaned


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
        if not (home_name and away_name and kickoff):
            continue
        if kickoff.endswith("Z") and len(kickoff) == 17:
            kickoff = kickoff[:-1] + ":00Z"

        st = ((comp.get("status") or {}).get("type") or {})
        st_state = (st.get("state") or "pre").lower()
        match_status = "live" if st_state == "in" else ("finished" if st_state == "post" else "scheduled")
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
        if league_key == "super_lig":
            try:
                base_payload = http_get_json(base_url)
                cal = (base_payload.get("leagues") or [{}])[0].get("calendar") or []
                upcoming_dates = [
                    c[:10].replace("-", "")
                    for c in cal
                    if isinstance(c, str) and c[:10] >= today_iso
                ]
                dates_to_check = upcoming_dates[:20]
            except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError, json.JSONDecodeError) as exc:
                print(f"ESPN takvim hatası ({league_key}): {exc}", file=sys.stderr)
            if not dates_to_check:
                dates_to_check = [(now + timedelta(days=d)).strftime("%Y%m%d") for d in range(0, 26)]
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
                payload = http_get_json(f"{base_url}?dates={ds}")
                league_matches.extend(_parse_espn_events(payload, league_key, overrides))
            except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError, json.JSONDecodeError) as exc:
                print(f"ESPN hatası ({league_key}/{ds}): {exc}", file=sys.stderr)

        if league_key != "super_lig" and len(league_matches) > 36:
            tr_games = [m for m in league_matches if _has_turkish_team(m)]
            eu_games = [m for m in league_matches if not _has_turkish_team(m)]
            league_matches = tr_games + eu_games[: max(0, 36 - len(tr_games))]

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
        time_str = (ev.get("strTime") or "17:00:00").strip()[:8]
        if not (home_name and away_name and date_str):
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


def fetch_api_football(api_key: str, overrides: dict) -> list[dict]:
    matches = []
    headers = {"x-apisports-key": api_key, "Accept": "application/json"}
    now = datetime.now(timezone.utc)
    season = now.year if now.month >= 7 else now.year - 1
    date_from = now.strftime("%Y-%m-%d")
    date_to = (now + timedelta(days=30)).strftime("%Y-%m-%d")

    for league_key, league_id in API_FOOTBALL_LEAGUES.items():
        url_next = f"https://v3.football.api-sports.io/fixtures?league={league_id}&season={season}&next=15"
        rows = _api_football_call(url_next, headers, f"{league_key}/next")
        if not rows:
            url_range = (
                f"https://v3.football.api-sports.io/fixtures"
                f"?league={league_id}&season={season}&from={date_from}&to={date_to}"
            )
            rows = _api_football_call(url_range, headers, f"{league_key}/range")

        for row in rows:
            fix = row.get("fixture") or {}
            teams = row.get("teams") or {}
            league = row.get("league") or {}
            home_name = (teams.get("home") or {}).get("name") or "Home"
            away_name = (teams.get("away") or {}).get("name") or "Away"
            kickoff = fix.get("date")
            if not kickoff:
                continue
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
                "status": "scheduled",
            }
            matches.append(apply_channel(item, overrides))
    return matches


def fetch_football_data_cl(api_key: str, overrides: dict) -> list[dict]:
    url = "https://api.football-data.org/v4/competitions/CL/matches?status=SCHEDULED,TIMED"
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
            "id": f"fd-cl-{raw.get('id')}",
            "sport": "football",
            "league": "champions_league",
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

    matches: list[dict] = []
    source_note = ""

    if api_fb_key:
        matches = fetch_api_football(api_fb_key, overrides)
        if matches:
            source_note = "API-Football (gerçek fikstür) + Türkiye yayıncı kuralları"

    if not matches:
        espn = fetch_espn_fixtures(overrides)
        if espn:
            matches = espn
            source_note = "ESPN açık fikstür (2026-2027) + Türkiye yayıncı kuralları"

    if not matches:
        tsdb = fetch_thesportsdb(overrides)
        if tsdb:
            matches = tsdb
            source_note = "TheSportsDB açık fikstür + Türkiye yayıncı kuralları"
    else:
        # Ziraat Türkiye Kupası (4960) maçlarını da ücretsiz ekle
        ztk = fetch_thesportsdb_league("turkish_cup", "4960", overrides)
        if ztk:
            matches.extend(ztk)
            source_note += " + Ziraat Türkiye Kupası"

    if fd_key:
        try:
            cl = fetch_football_data_cl(fd_key, overrides)
            if cl:
                matches = [m for m in matches if m.get("league") != "champions_league"] + cl
                source_note = (source_note + " + football-data.org (UCL)").strip(" +")
        except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError, json.JSONDecodeError) as exc:
            print(f"football-data.org hatası: {exc}", file=sys.stderr)

    manual = load_manual_matches(overrides)
    if manual:
        matches.extend(manual)
        source_note += " + özel kupa maçları"

    if not matches:
        print("Hiçbir kaynaktan yeni maç alınamadı; mevcut data/matches.json korundu.")
        return 0

    existing_data = load_existing_data()
    existing_matches = existing_data.get("matches") if isinstance(existing_data.get("matches"), list) else []
    existing_recent = existing_data.get("recentResults") if isinstance(existing_data.get("recentResults"), dict) else {}
    existing_standings = existing_data.get("standings") if isinstance(existing_data.get("standings"), dict) else {}

    matches = filter_and_dedupe(matches)
    if not matches:
        print("Filtreleme sonrası güncel maç kalmadı; mevcut data/matches.json korundu.")
        return 0

    # Geçici ESPN kesintisinde geniş fikstürün birkaç yedek maçla ezilmesini engelle
    if len(existing_matches) >= 30 and len(matches) < 20:
        print(f"Uyarı: Yeni fikstür çok küçük ({len(matches)} maç); mevcut {len(existing_matches)} maç korundu.")
        merged = existing_matches + (manual if manual else [])
        matches = filter_and_dedupe(merged) or existing_matches
        source_note = existing_data.get("sourceNote") or source_note

    recent_results = fetch_espn_recent_results(overrides)
    if not recent_results and existing_recent:
        print(f"Uyarı: Yeni son 5 maç formu alınamadı; mevcut {len(existing_recent)} takım verisi korundu.")
        recent_results = existing_recent

    standings = fetch_espn_standings()
    if not standings and existing_standings:
        print(f"Uyarı: Yeni puan durumu alınamadı; mevcut {len(existing_standings)} takım verisi korundu.")
        standings = existing_standings

    updated = {
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "season": "2026-2027",
        "sourceNote": source_note,
        "matches": matches,
        "recentResults": recent_results,
        "standings": standings,
    }
    DATA_PATH.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Güncellendi: {len(matches)} gerçek maç ({source_note}).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
