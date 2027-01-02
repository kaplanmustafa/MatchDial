"""Provider parsing and the daily request budget, with synthetic clubs and a simulated clock."""
import unittest
from datetime import datetime, timezone
import highlightly as hl
from feed import CAP, DAY, HOUR, MIN, Feed, day, near_reset, season
from teams import team
from events import observations, transition

def at(s): return int(datetime.fromisoformat(s).replace(tzinfo=timezone.utc).timestamp())

class Store:
    def __init__(self): self.rows, self.usage = {}, {}
    def load(self): return dict(self.rows)
    def save(self, key, value): self.rows[key] = value
    def used(self, d): return self.usage.get(d, 0)
    def take(self, d, cap):
        if self.used(d) >= cap: return False
        self.usage[d] = self.used(d) + 1; return True
    def sync(self, d, used): self.usage[d] = max(self.used(d), used)

class Provider:
    """Simulated API: results follow the clock; counts real requests per day."""
    def __init__(self, games): self.games, self.now, self.log, self.fail = games, 0, [], None
    def row(self, g):
        mid, league, kick, home, away = g[:5]; t = (self.now - kick) / 60
        state = ("Not started", None, None) if t < 0 else ("First half", int(t), "0 - 0") if t < 47 else ("Half time", 45, "1 - 0") if t < 62 \
            else ("Second half", int(t) - 17, "1 - 0") if t < 110 else ("Finished", 90, "2 - 0")
        side = lambda n: dict(id=sum(map(ord, n)) * 7 + len(n), name=n)
        return dict(id=mid, round="Regular Season - 17", date=hl.iso(kick), homeTeam=side(home), awayTeam=side(away),
                    league=dict(id=hl.LEAGUES[league]), state=dict(description=state[0], clock=state[1], score=dict(current=state[2])))
    def __call__(self, path, params):
        self.log.append((self.now, path, dict(params)))
        if self.fail: raise hl.ProviderError(self.fail)
        used = sum(day(t) == day(self.now) for t, *_ in self.log)
        if path == "/matches":
            rows = [self.row(g) for g in sorted(self.games, key=lambda g: -g[2]) if hl.LEAGUES[g[1]] == params["leagueId"] and day(g[2]) == params.get("date", day(g[2]))]
            o = params.get("offset", 0); return dict(data=rows[o:o + 100], pagination=dict(totalCount=len(rows))), used
        if path == "/standings": return dict(groups=[]), used
        g = next(g for g in self.games if str(g[0]) == path.rsplit("/", 1)[1]); r = self.row(g)
        if path.startswith("/lineups/"):
            xi = [[dict(name=f"P{i}", number=i) for i in range(11)]]
            return dict(homeTeam={**r["homeTeam"], "initialLineup": xi}, awayTeam={**r["awayTeam"], "initialLineup": xi}), used
        st = [dict(displayName="Corners", value=3)]
        return [{**r, "events": [], "statistics": [dict(team=r["homeTeam"], statistics=st), dict(team=r["awayTeam"], statistics=st)]}], used

def season_games(busy):
    """A realistic background season plus the matches under test."""
    games, mid = [], 1
    for li, league in enumerate(hl.LEAGUES):
        for week in range(18, 30):
            for n in range(9):
                games.append((mid, league, at("2026-08-21") + week * 7 * DAY + 15 * HOUR, f"{league} H{n}", f"{league} A{n}")); mid += 1
    return [g for g in games if day(g[2]) != day(busy[0][1])] + [(90000 + i, l, k, h, a) for i, (l, k, h, a) in enumerate(busy)]

def simulate(busy, start, hours, step=2, users=True, warm=True):
    """Ask for a refresh every `step` minutes, as a crowd of open apps would."""
    store, api = Store(), Provider(season_games(busy)); feed = Feed(store, api); now = start
    if warm:
        api.now = start - DAY // 2
        for _ in range(10): feed.refresh(api.now, 20)
    while now < start + hours * HOUR:
        api.now = now; feed.viewed = now if users else 0; feed.refresh(now, 2); now += step * MIN
    return feed, api, store

SATURDAY = [("super_lig", at("2027-02-06T10:30"), "Rizespor", "Konyaspor"), ("super_lig", at("2027-02-06T13:00"), "Goztepe", "Amed"),
            ("super_lig", at("2027-02-06T16:00"), "Galatasaray", "Besiktas")] + \
           [(l, at("2027-02-06T" + t), f"{l} {t}h", f"{l} {t}a") for l in hl.INTERNATIONAL for t in ("12:30", "15:00", "17:30", "20:00")]
EUROPE = [(l, at("2027-02-06T" + t), f"{l} {t} h{n}", f"{l} {t} a{n}") for l in ("europa_league", "conference_league") for t in ("17:45", "20:00") for n in range(8)] + \
         [("europa_league", at("2027-02-06T17:45"), "Besiktas", "Lyon"), ("conference_league", at("2027-02-06T20:00"), "Trabzonspor", "Ajax"), ("turkish_cup", at("2027-02-06T15:00"), "Fenerbahce", "Samsunspor")]

class Budget(unittest.TestCase):
    def gaps(self, api, league, first, last):
        t = [n for n, p, q in api.log if q.get("date") and q["leagueId"] == hl.LEAGUES[league] and first <= n <= last]
        return max(b - a for a, b in zip([first] + t, t + [last])) / 60, len(t)
    def test_busy_days_stay_under_cap_and_cover_every_match(self):
        for name, busy, league, last in (("saturday", SATURDAY, "super_lig", "17:50"), ("europe", EUROPE, "conference_league", "21:50")):
            with self.subTest(name):
                feed, api, store = simulate(busy, at("2027-02-06"), 24)
                sent = sum(day(t) == "2027-02-06" for t, *_ in api.log)
                self.assertLessEqual(sent, CAP); self.assertEqual(store.used("2027-02-06"), sent)
                first = max(k for l, k, *_ in busy if l == league and k <= at("2027-02-06T" + last))
                gap, polls = self.gaps(api, league, first, at("2027-02-06T" + last))
                print(f"\n{name}: {sent} istek, {polls} skor sorgusu, en uzun ara {gap:.0f} dk")
                self.assertLessEqual(gap, 18); self.assertLess(sent, CAP)  # paced: the cap is never what stops us
                end = {m["id"]: m for m in feed.matches(at("2027-02-06T23:59"))}
                for i in range(len(busy)): self.assertEqual(end[f"hl-{90000 + i}"]["status"], "finished", busy[i])
    def test_first_load_on_a_busy_day_still_fits(self):
        _, api, store = simulate(SATURDAY, at("2027-02-06T00:04"), 23, warm=False)
        self.assertLess(store.used("2027-02-06"), CAP); self.assertLessEqual(self.gaps(api, "super_lig", at("2027-02-06T16:00"), at("2027-02-06T17:50"))[0], 18)
    def test_single_match_day_is_quick(self):
        busy = [("super_lig", at("2027-02-06T17:00"), "Galatasaray", "Fenerbahce")]
        feed, api, _ = simulate(busy, at("2027-02-06"), 24)
        gap, polls = self.gaps(api, "super_lig", busy[0][1], busy[0][1] + 110 * MIN)
        print(f"\ntek maç: {len(api.log)} istek (ilk yükleme dahil), en uzun ara {gap:.0f} dk"); self.assertLessEqual(gap, 16)  # only the break is that long
    def test_unwatched_matches_are_cheap_but_alerts_are_not(self):
        busy = [("super_lig", at("2027-02-06T17:00"), "Galatasaray", "Fenerbahce")]; span = ("super_lig", busy[0][1], busy[0][1] + 110 * MIN)
        quiet = self.gaps(simulate(busy, at("2027-02-06"), 24, users=False)[1], *span)[1]; seen = self.gaps(simulate(busy, at("2027-02-06"), 24)[1], *span)[1]
        self.assertLess(quiet * 2, seen)
        feed = Feed(Store(), Provider([])); feed.followers = {"galatasaray"}
        self.assertTrue(feed.wanted([dict(home=dict(id="galatasaray"), away=dict(id="x"))], at("2027-02-06")))
    def test_first_load_and_week_stay_under_cap(self):
        _, api, store = simulate(SATURDAY, at("2027-02-04T09:00"), 24 * 8, step=6, warm=False)
        self.assertTrue(all(n <= CAP for n in store.usage.values()), store.usage)
        for d in store.usage: self.assertLessEqual(sum(day(t) == d for t, *_ in api.log), CAP)
    def test_counter_is_taken_before_sending_and_never_exceeded(self):
        store, api = Store(), Provider(season_games(SATURDAY)); feed = Feed(store, api); now = api.now = at("2027-02-06T16:30")
        store.usage[day(now)] = CAP - 6
        sent = feed.refresh(now, 50); self.assertEqual(sent, len(api.log)); self.assertEqual(store.used(day(now)), CAP - 6 + sent)
        store.usage[day(now)] = CAP
        self.assertIsNone(feed.call("/matches", {}, now)); self.assertEqual(feed.refresh(now + HOUR, 50), 0); self.assertEqual(len(api.log), sent)
    def test_failures_back_off_and_still_count(self):
        store, api = Store(), Provider(season_games(SATURDAY)); feed = Feed(store, api); api.fail = 500; start = at("2027-02-06T01:00")
        for i in range(22 * 60):
            api.now = start + i * MIN
            try: feed.refresh(api.now, 20)
            except hl.ProviderError: pass
        self.assertLess(len(api.log), 30); self.assertEqual(store.used(day(start)), len(api.log))
    def test_rate_limit_stops_the_day(self):
        store, api = Store(), Provider(season_games(SATURDAY)); feed = Feed(store, api); api.fail = 429; api.now = at("2027-02-06T09:00")
        with self.assertRaises(hl.ProviderError): feed.refresh(api.now, 20)
        api.fail = None; self.assertEqual(feed.refresh(api.now + 6 * HOUR, 20), 0); self.assertEqual(len(api.log), 1)
    def test_provider_count_wins_and_reset_edge_is_avoided(self):
        store, api = Store(), Provider([]); feed = Feed(store, lambda p, q: (api(p, q)[0], 80)); api.now = at("2027-02-06T09:00")
        feed.refresh(api.now, 1); self.assertEqual(store.used(day(api.now)), 80)
        midnight = at("2027-02-06"); self.assertTrue(near_reset(midnight + 60)); self.assertTrue(near_reset(midnight - 60)); self.assertFalse(near_reset(midnight + 180))

class Output(unittest.TestCase):
    def test_payload_and_notifications(self):
        busy = [("super_lig", at("2027-02-06T17:00"), "Galatasaray", "Fenerbahce")]; feed, api, _ = simulate(busy, at("2027-02-06T12:00"), 4)
        steps, state, body = [], None, None
        for i in range(0, 300, 4):
            api.now = now = at("2027-02-06T16:00") + i * MIN; feed.refresh(now, 5); body = feed.payload(now)
            seen = observations({**body, "updatedAt": hl.iso(now)}, now).get("hl-90000")
            if seen:
                state, kind = transition(state, seen)
                if kind: steps.append(kind)
        self.assertEqual(steps, ["start", "score", "end"])
        m = next(m for m in body["matches"] if m["id"] == "hl-90000")
        self.assertEqual((m["homeTeam"]["id"], m["homeTeam"]["country"], m["channel"], m["matchday"], m["homeScore"]), ("galatasaray", "TR", "beIN Sports 1", "Hafta 17", 2))
        self.assertEqual(m["details"]["state"], "finished"); self.assertEqual(len(m["details"]["lineups"]["home"]), 11)
        self.assertEqual(body["recentResults"]["fenerbahce"][-1]["result"], "L")
        self.assertEqual(body["season"], "2026-2027")
    def test_season_turns_in_july(self):
        self.assertEqual((season(at("2027-06-30")), season(at("2027-07-01"))), (2026, 2027))
    def test_only_playable_fixtures(self):
        api = Provider([]); base = api.row((1, "super_lig", 100, "Amed", "Erzurum BB")); now = 200
        self.assertEqual(hl.match({**base, "state": {"description": "Not started"}}, "super_lig", now)["home"]["id"], "amedspor")
        for kind in ("Postponed", "Cancelled", "Abandoned", "To be announced", "Unknown"):
            self.assertEqual(hl.match({**base, "state": {"description": kind}}, "super_lig", now)["status"], "hidden")
        self.assertEqual(hl.match({**base, "state": {"description": "Finished", "score": {"current": None}}}, "super_lig", now)["status"], "hidden")
        for bad in (None, {}, {**base, "id": "x"}, {**base, "date": "x"}, {**base, "league": {"id": 5}}, {**base, "awayTeam": base["homeTeam"]}): self.assertIsNone(hl.match(bad, "super_lig", now))
    def test_details_refuse_another_fixture(self):
        api = Provider([]); row = api.row((7, "super_lig", 100, "Galatasaray", "Besiktas")); m = hl.match(row, "super_lig", 200)
        h, a = row["homeTeam"], row["awayTeam"]
        row.update(events=[dict(team=a, type="Goal", time="90+5", player="A", assist="B"), dict(team=h, type="Substitution", time="45", player="Out", substituted="In"), dict(team=h, type="VAR Penalty", time="9")],
                   statistics=[dict(team=h, statistics=[dict(displayName="Possession", value=.59), dict(displayName="Shots on target", value=4), dict(displayName="Shots off target", value=3), dict(displayName="Blocked shots", value=4)]),
                               dict(team=a, statistics=[dict(displayName="Possession", value=.41), dict(displayName="Shots on target", value=1), dict(displayName="Shots off target", value=0), dict(displayName="Blocked shots", value=0)])])
        d = hl.details([row], m)
        self.assertEqual(d["stats"], [dict(key="possession", home=59, away=41), dict(key="shots", home=11, away=1), dict(key="onTarget", home=4, away=1)])
        self.assertEqual([(e["minute"], e["player"]) for e in d["events"]], [("45'", "In / Out"), ("90+5'", "A / B")])
        self.assertIsNone(hl.details([{**row, "id": 8}], m)); self.assertIsNone(hl.details([{**row, "homeTeam": a, "awayTeam": h}], m))
    def test_team_names(self):
        for name, tid in {"Gazişehir Gaziantep": "gaziantep", "Yeni Çorumspor": "corum-fk", "İstanbul Başakşehir": "basaksehir", "Kocaelispor FK": "kocaelispor", "Bodø/Glimt": "bodo-glimt", "Atlético Madrid": "atletico-de-madrid"}.items():
            self.assertEqual(team(name)["id"], tid)
        self.assertEqual(team("Yeni Kulüp 2", "TR"), dict(id="yeni-kulup-2", name="Yeni Kulüp 2", shortName="YEN", country="TR")); self.assertIsNone(team(""))
if __name__ == "__main__": unittest.main()
