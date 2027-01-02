import unittest,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from match_details import parse_summary
class Summary(unittest.TestCase):
    def test_verified_summary(self):
        m={"kickoffUTC":"2027-01-02T14:00:00Z","homeTeam":{"name":"Galatasaray"},"awayTeam":{"name":"Besiktas"}}
        c={"date":m["kickoffUTC"],"status":{"type":{"state":"in"}},"competitors":[{"homeAway":"home","team":{"id":"1","displayName":"Galatasaray"}},{"homeAway":"away","team":{"id":"2","displayName":"Besiktas"}}]}
        p={"header":{"id":"42","competitions":[c]},"boxscore":{"teams":[{"team":{"id":"1"},"statistics":[{"name":"totalShots","displayValue":"0"},{"name":"possessionPct","displayValue":"54.1"}]},{"team":{"id":"2"},"statistics":[{"name":"totalShots","displayValue":"3"},{"name":"possessionPct","displayValue":"45.9"},{"name":"redCards","displayValue":"0"}]}]},"keyEvents":[{"type":{"text":"Goal"},"team":{"id":"2"},"clock":{"displayValue":"45+2'"},"participants":[{"athlete":{"displayName":"Synthetic player"}}]}],"rosters":[{"team":{"id":"1"},"roster":[{"starter":True,"athlete":{"displayName":f"Player {i}"},"jersey":str(i+1)} for i in range(11)]}]}
        now="2027-01-02T15:00:00Z"
        d=parse_summary(p,m,"42",now)
        self.assertEqual(d["stats"],[{"key":"shots","home":0,"away":3},{"key":"possession","home":54,"away":46}])
        self.assertEqual(d["events"][0]["side"],"away");self.assertEqual(len(d["lineups"]["home"]),11)
        self.assertIsNone(parse_summary(p,m,"43",now))
        self.assertIsNone(parse_summary(p,{**m,"homeTeam":{"name":"Fenerbahce"}},"42",now))
        c["status"]["type"]["state"]="pre";d=parse_summary(p,m,"42",now);self.assertFalse(d["events"]);self.assertFalse(d["stats"])
        p["rosters"][0]["roster"].pop();self.assertIsNone(parse_summary(p,m,"42",now))
    def test_bad_shapes(self):
        self.assertIsNone(parse_summary({"header":[]},{},"42",""))
