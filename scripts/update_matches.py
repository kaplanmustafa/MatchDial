#!/usr/bin/env python3
"""MatchDial veri güncelleyici (Python standart kütüphanesi, harici paket yok)."""

import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "matches.json"

DEFAULT_CHANNELS = {
    "super_lig": ("beIN Sports 1", False),
    "champions_league": ("TRT 1 / tabii spor", True),
    "europa_league": ("TRT 1 / tabii spor", False),
    "conference_league": ("tabii spor", False),
    "turkish_cup": ("ATV / A Spor", True),
}

TURKISH_TEAMS_KEYWORDS = (
    "galatasaray", "fenerbahçe", "fenerbahce", "beşiktaş", "besiktas",
    "trabzonspor", "başakşehir", "basaksehir", "samsunspor", "eyüpspor",
    "göztepe", "kasımpaşa",
)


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


def fetch_football_data_cl(api_key: str) -> list[dict]:
    url = "https://api.football-data.org/v4/competitions/CL/matches?status=SCHEDULED,TIMED"
    req = urllib.request.Request(url, headers={"X-Auth-Token": api_key, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        payload = json.loads(resp.read().decode("utf-8"))

    matches = []
    channel, is_free = DEFAULT_CHANNELS["champions_league"]
    for raw in payload.get("matches", [])[:25]:
        home = raw.get("homeTeam", {})
        away = raw.get("awayTeam", {})
        home_name = home.get("shortName") or home.get("name") or "Home"
        away_name = away.get("shortName") or away.get("name") or "Away"
        kickoff = raw.get("utcDate")
        if not kickoff:
            continue
        matchday = raw.get("matchday")
        matches.append({
            "id": f"fd-cl-{raw.get('id')}",
            "league": "champions_league",
            "matchday": f"MD {matchday}" if matchday else None,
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
            "channel": channel,
            "isFreeToAir": is_free,
            "stadium": raw.get("venue"),
            "status": "scheduled",
        })
    return matches


def main() -> int:
    if not DATA_PATH.exists():
        print(f"Hata: {DATA_PATH} bulunamadı.", file=sys.stderr)
        return 1
    existing = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    api_key = os.environ.get("FOOTBALL_DATA_API_KEY", "").strip()
    if not api_key:
        print("FOOTBALL_DATA_API_KEY tanımlı değil; mevcut veri doğrulandı ve korundu.")
        return 0
    try:
        cl_matches = fetch_football_data_cl(api_key)
    except urllib.error.URLError as exc:
        print(f"API erişim hatası, mevcut veri korunuyor: {exc}", file=sys.stderr)
        return 0
    if not cl_matches:
        return 0
    non_cl = [m for m in existing.get("matches", []) if not str(m.get("id", "")).startswith("fd-cl-")]
    merged = sorted(non_cl + cl_matches, key=lambda m: m.get("kickoffUTC", ""))
    updated = {
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "season": existing.get("season", "2026-2027"),
        "sourceNote": "Updated automatically via GitHub Actions + football-data.org",
        "matches": merged,
    }
    DATA_PATH.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Güncellendi: toplam {len(merged)} maç.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
