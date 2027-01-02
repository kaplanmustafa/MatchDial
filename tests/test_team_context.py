import unittest, sys, json
from pathlib import Path
from datetime import datetime, timezone
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from official_fixtures import parse_tff_standings, parse_tff_results
from update_matches import parse_api_football_rows, filter_and_dedupe
class ContextTests(unittest.TestCase):
    def test_snapshot_table_integrity(self):
        snap=json.loads((Path(__file__).resolve().parents[1]/"data"/"team_context.json").read_text())
        table=sorted(snap["standings"].values(),key=lambda r:r["rank"])
        html="<p>O G B M A Y AV P</p>"+"".join(f"<div>{r['rank']}. {r['name']} {r['played']} {r['wins']} {r['draws']} {r['losses']} {r['goalsFor']} {r['goalsAgainst']} {r['goalDiff']} {r['points']}</div>" for r in table)
        self.assertEqual(len(parse_tff_standings(html)),18)
        self.assertEqual(parse_tff_standings("<p>O G B M A Y AV P</p><p>1. Galatasaray 1 1 0 0 2 0 2 3</p>"),{})
    def test_only_old_published_results(self):
        html="<div>19.12.2026 19:00 GALATASARAY A.Ş. 1 - 1 CORENDON ALANYASPOR Detaylar</div>"
        self.assertEqual(len(parse_tff_results(html,16,datetime(2027,1,2,tzinfo=timezone.utc))),1)
        self.assertEqual(parse_tff_results(html,16,datetime(2026,12,19,17,tzinfo=timezone.utc)),{})

    def test_api_score_timestamp_and_dedupe(self):
        row={"fixture":{"id":123,"date":"2027-01-02T14:00:00Z","status":{"short":"1H","elapsed":30}},
             "teams":{"home":{"name":"Galatasaray"},"away":{"name":"Beşiktaş"}},
             "league":{"round":"Regular Season"},"goals":{"home":1,"away":0}}
        parsed=parse_api_football_rows([row],"super_lig",{})
        self.assertEqual(parsed[0]["status"],"live")
        self.assertEqual(parsed[0]["homeScore"],1)
        self.assertEqual(parsed[0]["scoreSource"],"API-Football")
        self.assertTrue(parsed[0]["scoreUpdatedAt"])
        scheduled=dict(parsed[0],id="official-match",status="scheduled")
        result=filter_and_dedupe([scheduled,parsed[0]],datetime(2027,1,2,15,tzinfo=timezone.utc))
        self.assertEqual(result[0]["id"],"official-match")
        self.assertEqual(result[0]["status"],"live")
