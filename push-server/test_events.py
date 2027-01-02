import unittest
from datetime import datetime,timezone
from events import observations,transition,message

NOW=1800000000
def iso(t): return datetime.fromtimestamp(t,timezone.utc).isoformat()
def fixture(status="scheduled", observed=NOW, score=(0,0),source="Highlightly"):
    return {"id":"m1","kickoffUTC":iso(NOW-60),"status":status,"homeScore":score[0],"awayScore":score[1],
            "scoreUpdatedAt":iso(observed),"scoreSource":source,
            "homeTeam":{"id":"gs","shortName":"GS"},"awayTeam":{"id":"fb","shortName":"FB"}}
def row(m,now=NOW): return observations({"updatedAt":iso(now),"matches":[m]},now).get("m1")
class Events(unittest.TestCase):
    def test_first_observation_silent(self):
        state=row(fixture("live"));self.assertEqual(transition(None,state),(state,None))
    def test_start_score_finish_and_no_replay(self):
        a=row(fixture(),NOW-10);b=row(fixture("live"),NOW)
        self.assertEqual(transition(a,b)[1],"start")
        c=row(fixture("live",NOW+1,(2,1)),NOW+1)
        self.assertEqual(transition(b,c)[1],"score")
        self.assertEqual(transition(c,c)[1],None)
        d=row(fixture("finished",NOW+2,(2,1)),NOW+2)
        self.assertEqual(transition(c,d)[1],"end")
        self.assertEqual(transition(d,c),(d,None))
    def test_stale_unknown_invalid_untrusted(self):
        for m in [fixture("live",NOW-1201),fixture("live",source="unknown"),fixture("live",score=(True,0)),fixture("live",NOW+61)]:self.assertIsNone(row(m))
    def test_correction_not_goal(self):
        a=row(fixture("live",NOW,(2,1)))
        b=row(fixture("live",NOW+1,(1,1)),NOW+1)
        self.assertEqual(transition(a,b)[1],"score")
        self.assertEqual(message({"id":"e","matchId":"m1","kind":"score","snapshot":b},"tr","synthetic")["body"],"Skor güncellendi")
    def test_verified_finish_even_when_live_poll_missed(self):
        a=row(fixture(),NOW-10);b=row(fixture("finished"),NOW)
        self.assertEqual(transition(a,b)[1],"end")
    def test_stale_feed(self):
        with self.assertRaises(ValueError):observations({"updatedAt":iso(NOW-1201),"matches":[fixture()]},NOW)
if __name__=="__main__":unittest.main()
