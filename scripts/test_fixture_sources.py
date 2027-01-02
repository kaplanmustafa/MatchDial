import unittest
from datetime import datetime, timezone
from official_fixtures import snapshot, parse_tff, parse_uefa, make_match
from update_matches import filter_and_dedupe, short_code, apply_channel

NOW = datetime(2027,1,2,10,tzinfo=timezone.utc)
def match(row):
    return make_match(row, short_code, apply_channel, {})

class FixtureTests(unittest.TestCase):
    def test_verified_snapshot(self):
        rows = [match(row) for row in snapshot()["fixtures"]]
        actual = filter_and_dedupe(rows, NOW)
        self.assertEqual(len(actual),99)
        self.assertEqual(sum(m["league"]=="super_lig" for m in actual),27)
        self.assertEqual(sum(m["league"]=="champions_league" for m in actual),36)
        self.assertEqual(sum(m["league"]=="europa_league" for m in actual),36)
        self.assertEqual(len({m["id"] for m in actual}),99)
    def test_tff_parser(self):
        html = '<table><tr><td>15.01.2027 20:00</td><td>GAZİANTEP FUTBOL KULÜBÜ A.Ş.</td><td>-</td><td>GALATASARAY A.Ş.</td><td>Detaylar</td></tr></table>'
        row = parse_tff(html,17)[0]
        self.assertEqual(match(row)["kickoffUTC"],"2027-01-15T17:00:00Z")
        self.assertEqual(parse_tff(html.replace("20:00",""),17),[])
    def test_uefa_parser(self):
        html = '<p>Kick-offs are 21:00 unless stated; all times CET.</p><h2>Matchday 7</h2><p>Tuesday 19 January 2027<br><a>Galatasaray vs Feyenoord</a> (18:45)<br><a>Inter vs Liverpool</a></p>'
        rows = parse_uefa(html,"champions_league")
        self.assertEqual([match(r)["kickoffUTC"] for r in rows],["2027-01-19T17:45:00Z","2027-01-19T20:00:00Z"])
    def test_merge_partial_and_aliases(self):
        rows = [match(row) for row in snapshot()["fixtures"][:3]]
        original = rows[0]
        duplicate = {**original,"id":"another-provider","homeTeam":{**original["homeTeam"],"name":"Gaziantep FK"},"kickoffUTC":"2027-01-15T18:00:00Z"}
        expired = {**rows[1],"kickoffUTC":"2026-12-20T00:00:00Z"}
        actual = filter_and_dedupe([original,duplicate,expired,*rows[1:]], NOW)
        self.assertEqual(len(actual),3)
        self.assertEqual(actual[0]["id"],original["id"])
if __name__=="__main__":
    unittest.main()
