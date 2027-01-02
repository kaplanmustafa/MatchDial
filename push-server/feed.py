"""Fixture feed: decides which provider request is worth making, and builds the app payload.

The daily allowance is the design constraint. Every request first takes a unit from a
database counter, so no number of app users, restarts or parallel workers can exceed CAP.
Readers only ever get the stored copy.
"""
import json, math, threading, time
from datetime import datetime, timezone
from pathlib import Path
import highlightly as hl
import teams

CAP = 95                    # provider allows 100 per UTC day; the rest is a safety margin
MIN, HOUR, DAY = 60, 3600, 86400
MATCH_LENGTH = 115 * MIN    # typical kickoff to final whistle
LIVE_LIMIT = 200 * MIN      # stop following a match that never reports an end
FASTEST, FASTEST_OTHER, SLOWEST_OTHER = 3 * MIN, 5 * MIN, 15 * MIN
UNWATCHED = 12 * MIN        # no open app and no alert: keep the score roughly current only
SPARE = 4                   # planning aims to end the day with this many unused
PAGE = 100
DEFAULT_CHANNEL = ("Yayın bekleniyor", False)

def utc(ts): return datetime.fromtimestamp(ts, timezone.utc)
def day(ts): return utc(ts).strftime("%Y-%m-%d")
def season(ts):
    d = utc(ts); return d.year - (d.month < 7)
def near_reset(ts): return not 2 * MIN <= ts % DAY < DAY - 2 * MIN

def channel(m, rules):
    pairs = rules.get("byTeamPair", {}); h, a = m["home"]["id"], m["away"]["id"]
    european = m["league"] in ("champions_league", "europa_league", "conference_league")
    defaults = rules.get("leagueDefaults", {})
    rule = (rules.get("byMatchId", {}).get(m["id"])
            or (m["league"] in hl.DOMESTIC and (pairs.get(f"{h}-{a}") or pairs.get(f"{a}-{h}")))
            or (european and hl.has_tr(m) and defaults.get(m["league"] + "_tr")) or defaults.get(m["league"]) or {})
    return rule.get("channel", DEFAULT_CHANNEL[0]), bool(rule.get("isFreeToAir", DEFAULT_CHANNEL[1]))

class Feed:
    """store: load() -> {key: value}, save(key, value), take(day, cap) -> bool, used(day), sync(day, used)."""
    def __init__(self, store, fetch, rules=None):
        self.store, self.fetch = store, fetch
        self.rules = rules if rules is not None else json.loads(Path(__file__).with_name("channel_overrides.json").read_text("utf-8"))
        self.lock = threading.Lock(); self.state = None; self.body = None
        self.failures = 0; self.retry_at = 0
        self.viewed = 0; self.followers = set()  # who would notice a score right now

    # --- state -------------------------------------------------------------
    def load(self):
        if self.state is None: self.state = self.store.load()
    def get(self, key, default): return self.state.get(key, default)
    def put(self, key, value):
        self.state[key] = value; self.store.save(key, value)
    def league(self, name, now):
        rec = self.state.get("league:" + name)
        return rec if rec and rec["season"] == season(now) else dict(season=season(now), matches={}, full=0, window=0, polls={}, scan=None)
    def matches(self, now):
        for name in hl.LEAGUES: yield from self.league(name, now)["matches"].values()

    def wanted(self, group, now):
        """Is anyone looking: an open app in the last ten minutes, or an alert for one of these teams?"""
        return now - self.viewed <= 10 * MIN or any(m[s]["id"] in self.followers for m in group for s in ("home", "away"))

    @staticmethod
    def idle(group, now):
        """Nothing can change yet: every started match is in the first minutes of its break."""
        on = [m for m in group if m["kickoff"] <= now]
        return bool(on) and all(m.get("clock") == "HT" and now - m.get("break", now) < 12 * MIN for m in on)

    # --- planning ----------------------------------------------------------
    def groups(self, now):
        """One live request covers a whole league day: {(league, date): matches still worth following}."""
        out = {}
        for m in self.matches(now):
            if m["kickoff"] // DAY == now // DAY and m["status"] in ("scheduled", "live") and now < m["kickoff"] + LIVE_LIMIT:
                out.setdefault((m["league"], day(now)), []).append(m)
        return out

    @staticmethod
    def first_class(group): return any(m["league"] in hl.DOMESTIC or hl.has_tr(m) for m in group)

    @staticmethod
    def followed(group, now):
        """Seconds of play left today in this league, counting simultaneous matches once."""
        total, end = 0, now
        for m in sorted(group, key=lambda m: m["kickoff"]):
            a, b = max(m["kickoff"], end), m["kickoff"] + MATCH_LENGTH
            if b > a: total += b - a; end = b
        return total

    def plan(self, now):
        """Requests due now, most important first, as (kind, argument)."""
        left = CAP - self.store.used(day(now)); due = []
        recs = {n: self.league(n, now) for n in hl.LEAGUES}
        order = list(hl.LEAGUES)
        empty = [n for n in order if not recs[n]["full"]]
        stale = [n for n in order if recs[n]["full"] and max(recs[n]["full"], recs[n]["window"]) // DAY < now // DAY]
        groups = self.groups(now)
        ours = {k: g for k, g in groups.items() if self.first_class(g)}
        others = {k: g for k, g in groups.items() if k not in ours}
        covered = [m for m in self.matches(now) if now - 18 * HOUR < m["kickoff"] < now + DAY and hl.has_tr(m)
                   and (m["status"] == "finished" or m["kickoff"] // DAY == now // DAY and m["status"] in ("scheduled", "live"))]
        extra = self.get("details", {})
        missing = sum((not extra.get(m["id"], {}).get("lineups") and m["status"] != "finished") + (not extra.get(m["id"], {}).get("final")) for m in covered)

        # What must still fit into today before scores may use the rest.
        reserve = 4 * len(empty) + len(stale) + missing + 2 + len(others) + SPARE
        budget = max(1, left - reserve)
        need = sum(self.followed(g, now) for g in ours.values())
        pace = max(FASTEST, need / budget)
        spare = budget - math.ceil(need / pace)
        other_need = sum(self.followed(g, now) for g in others.values())
        other_pace = max(FASTEST_OTHER, other_need / spare) if spare > 0 else math.inf
        self.pace = pace

        def waited(key): return now - recs[key[0]]["polls"].get(key[1], 0)
        for key, g in ours.items():
            if min(m["kickoff"] for m in g) <= now and waited(key) >= (pace if self.wanted(g, now) else max(pace, UNWATCHED)) and not self.idle(g, now): due.append(("live", key))
        due += [("full", n) for n in empty]
        for m in covered:
            d = extra.get(m["id"], {}); since = now - m["kickoff"]
            if (m["status"] != "finished" and len(d.get("lineups", {})) < 2 and -30 * MIN <= since <= 45 * MIN
                    and d.get("lineup_tries", 0) < 2 and now - d.get("lineup_at", 0) >= 20 * MIN): due.append(("lineup", m["id"]))
            # Statistics settle shortly after the whistle; try twice at most.
            if (m["status"] == "finished" and not d.get("final") and now - m["observed"] >= 5 * MIN
                    and d.get("final_tries", 0) < 2 and now - d.get("at", 0) >= 20 * MIN): due.append(("detail", m["id"]))
        table = self.get("standings", dict(at=0, rows={}))
        ended = max((m["observed"] for m in recs["super_lig"]["matches"].values() if m["status"] == "finished"), default=0)
        if now - table["at"] > 3 * DAY or (now - ended >= HOUR and table["at"] < ended + HOUR and now - table["at"] >= 3 * HOUR): due.append(("standings", None))
        due += [("window", n) for n in stale]
        for key, g in others.items():
            over = [now >= m["kickoff"] + MATCH_LENGTH for m in g]
            if other_pace <= SLOWEST_OTHER: ready = min(m["kickoff"] for m in g) <= now and waited(key) >= (other_pace if self.wanted(g, now) else 2 * UNWATCHED) and not self.idle(g, now)
            else: ready = (all(over) or any(over) and spare > 2 * len(others)) and waited(key) >= 30 * MIN
            if ready: due.append(("live", key))
        # Re-read one whole season a day so that removed fixtures disappear.
        running = [n for n in order if recs[n]["scan"] and recs[n]["full"]]
        old = sorted((n for n in order if 0 < recs[n]["full"] < now - 7 * DAY), key=lambda n: recs[n]["full"])
        if running: due.append(("full", running[0]))
        elif old and spare > 20 and day(self.get("rescan", 0)) != day(now): due.append(("full", old[0]))
        if pace <= FASTEST and spare > 20:
            due += [("detail", m["id"]) for m in covered if m["status"] == "live" and now - extra.get(m["id"], {}).get("at", 0) >= 20 * MIN]
        # The unused margin is only for scores.
        return due if left > SPARE else [t for t in due if t[0] == "live"]

    def active(self, now):
        """True while somebody should keep asking: a match is on or about to start."""
        self.load()
        return any(m["kickoff"] - 35 * MIN <= now for g in self.groups(now).values() if self.first_class(g) for m in g)

    # --- requests ----------------------------------------------------------
    def call(self, path, params, now):
        if near_reset(now) or not self.store.take(day(now), CAP): return None
        try: data, used = self.fetch(path, params)
        except hl.ProviderError as e:
            if e.status == 429: self.store.sync(day(now), CAP)
            raise
        # Trust the provider's own count when it is higher (key also used elsewhere).
        if used is not None: self.store.sync(day(now), used)
        return data

    def merge(self, name, rec, rows, now):
        ids = []
        for row in rows:
            m = hl.match(row, name, now)
            if not m: continue
            old = rec["matches"].get(m["id"]); ids.append(m["id"])
            # Keep the moment a result was first seen.
            if old and m["status"] == old["status"] == "finished" and m["score"] == old["score"]: m["observed"] = old["observed"]
            if m.get("clock") == "HT": m["break"] = old["break"] if old and old.get("clock") == "HT" and "break" in old else int(now)
            rec["matches"][m["id"]] = m
        return ids

    def run(self, kind, arg, now):
        """Perform one planned request. False when the allowance refused it."""
        if kind in ("live", "window", "full"):
            name = arg[0] if kind == "live" else arg
            rec = self.league(name, now); params = dict(leagueId=hl.LEAGUES[name], season=rec["season"], limit=PAGE)
            if kind == "live": params["date"] = arg[1]
            elif kind == "full": params["offset"] = (rec["scan"] or {}).get("offset", 0)
            else:
                # Newest fixtures come first: skip those far ahead so the page covers the coming weeks.
                params["offset"] = max(0, sum(m["kickoff"] > now + 45 * DAY for m in rec["matches"].values()) - 5)
            data = self.call("/matches", params, now)
            if data is None: return False
            rows, total = hl.page(data); ids = self.merge(name, rec, rows, now)
            if kind == "live": rec["polls"] = {arg[1]: now}
            elif kind == "window": rec["window"] = now
            else:
                seen = (rec["scan"] or {}).get("seen", []) + ids; end = params["offset"] + PAGE
                if rows and end < total: rec["scan"] = dict(offset=end, seen=seen)
                else:
                    if rec["full"]: self.put("rescan", now)
                    rec.update(scan=None, full=now, matches={i: rec["matches"][i] for i in set(seen)})
            self.put("league:" + name, rec)
        elif kind == "standings":
            data = self.call("/standings", dict(leagueId=hl.LEAGUES["super_lig"], season=season(now)), now)
            if data is None: return False
            old = self.get("standings", dict(rows={}, asOf=None)); rows = hl.standings(data)
            self.put("standings", dict(at=now, rows=rows or old["rows"], asOf=day(now) if rows else old.get("asOf")))
        else:
            m = next(m for m in self.matches(now) if m["id"] == arg)
            path = ("/lineups/" if kind == "lineup" else "/matches/") + arg.removeprefix("hl-")
            data = self.call(path, {}, now)
            if data is None: return False
            keep = {x["id"] for x in self.matches(now) if x["kickoff"] > now - 2 * DAY}
            everything = {k: v for k, v in self.get("details", {}).items() if k in keep}; d = dict(everything.get(arg, {}))
            if kind == "lineup":
                d.update(lineup_at=now, lineup_tries=d.get("lineup_tries", 0) + 1, lineups={**d.get("lineups", {}), **hl.lineups(data, m)})
            else:
                new = hl.details(data, m); d["at"] = now
                if m["status"] == "finished": d["final_tries"] = d.get("final_tries", 0) + 1
                if new: d.update(new, observed=now, state=m["status"], final=m["status"] == "finished" and bool(new["stats"]))
            everything[arg] = d; self.put("details", everything)
        return True

    def refresh(self, now, limit):
        """Make at most `limit` due requests. Returns how many were made."""
        if not self.lock.acquire(blocking=False): return 0
        made = 0
        try:
            self.load()
            if now < self.retry_at: return 0
            started = time.monotonic()
            while made < limit and time.monotonic() - started < 40:
                due = self.plan(now)
                if not due: break
                try:
                    if not self.run(*due[0], now): break
                except Exception:
                    # A provider fault must not burn the day's allowance on repeats.
                    self.failures += 1; made += 1
                    self.retry_at = now + min(HOUR, 5 * MIN * 2 ** (self.failures - 1))
                    raise
                self.failures = 0; made += 1
            return made
        finally:
            if made: self.body = None
            self.lock.release()

    # --- output ------------------------------------------------------------
    def unconfirmed(self, now):
        """League rounds weeks ahead are listed with one placeholder time until dates are set."""
        rounds = {}
        for m in self.league("super_lig", now)["matches"].values(): rounds.setdefault(m["round"], []).append(m)
        return {m["id"] for g in rounds.values() if len(g) >= 6 and len({m["kickoff"] for m in g}) == 1 and g[0]["kickoff"] > now + 14 * DAY for m in g}

    def payload(self, now):
        self.load()
        extra, hidden = self.get("details", {}), self.unconfirmed(now); main, foreign, results = [], [], {}
        latest = max([r.get("window", 0) for r in self.state.values() if isinstance(r, dict)] + [r.get("full", 0) for r in self.state.values() if isinstance(r, dict)]
                     + [t for r in self.state.values() if isinstance(r, dict) for t in r.get("polls", {}).values()] + [0])
        for m in sorted(self.matches(now), key=lambda m: (m["kickoff"], m["id"])):
            if m["status"] == "finished" and m["league"] not in hl.INTERNATIONAL:
                a, b = m["score"]
                for side, other, x, y in (("home", "away", a, b), ("away", "home", b, a)):
                    if m[side]["id"] in teams.TR:
                        results.setdefault(m[side]["id"], []).append(dict(id=m["id"], opponent=m[other]["name"], homeAway=side, teamScore=x, opponentScore=y,
                            result="W" if x > y else "L" if x < y else "D", kickoffUTC=hl.iso(m["kickoff"]), league=m["league"]))
            intl = m["league"] in hl.INTERNATIONAL
            past = {"finished": 18 * HOUR, "live": 4 * HOUR}.get(m["status"], 2 * HOUR)
            if m["status"] == "hidden" or m["id"] in hidden or not now - past <= m["kickoff"] <= now + (14 if intl else 60) * DAY: continue
            ch, free = channel(m, self.rules); d = extra.get(m["id"], {})
            row = dict(id=m["id"], sport="football", league=m["league"], matchday=m["round"], homeTeam=m["home"], awayTeam=m["away"],
                       kickoffUTC=hl.iso(m["kickoff"]), stadium=d.get("stadium"), channel=ch, isFreeToAir=free, status=m["status"],
                       statusLabel={"live": "CANLI", "finished": "MS"}.get(m["status"], "Planlı"))
            if "score" in m:
                row.update(homeScore=m["score"][0], awayScore=m["score"][1], displayClock=m.get("clock"), scoreUpdatedAt=hl.iso(m["observed"]), scoreSource=hl.SOURCE)
            fresh = d.get("state") == m["status"]
            stats, events, xi = d.get("stats", []) if fresh else [], d.get("events", []) if fresh else [], d.get("lineups", {})
            if stats or events or xi:
                seen = d.get("observed", 0) if fresh else d.get("lineup_at", 0)
                row["details"] = dict(source=hl.SOURCE, observedAt=hl.iso(seen or d["lineup_at"]), state=m["status"], stats=stats, events=events, lineups=xi)
            (foreign if intl else main).append(row)
        table = self.get("standings", {})
        out = dict(updatedAt=hl.iso(latest), season=f"{season(now)}-{season(now) + 1}", sourceNote=hl.SOURCE, matches=main, internationalMatches=foreign,
                   recentResults={k: v[-5:] for k, v in results.items()}, standings=table.get("rows", {}))
        if table.get("asOf"): out.update(contextAsOf=table["asOf"], contextSource=hl.SOURCE)
        return out
