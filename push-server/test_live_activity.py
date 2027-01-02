import unittest
from unittest.mock import patch
import live_activity as la
class LivePayload(unittest.TestCase):
    def setUp(self):
        self.now=1800000000
        self.state={"kickoff":self.now-1800,"observed":self.now-30,"status":"live","score":[1,0],"clock":"34′"}
    def test_apple_reference_date_and_status(self):
        a=la.payload_for(self.state,"tr",self.now)["aps"]
        self.assertEqual(a["content-state"]["kickoff"],self.state["kickoff"]-978307200)
        self.assertEqual(a["content-state"]["score"],"1–0")
        self.assertEqual(a["stale-date"],self.state["observed"]+1200)
        self.assertEqual(a["content-state"]["clock"],"34′")
        self.assertEqual(a["event"],"update")
    def test_end_final_and_stale(self):
        self.state["status"]="finished"
        a=la.payload_for(self.state,"en",self.now)["aps"]
        self.assertEqual(a["event"],"end");self.assertEqual(a["content-state"]["statusLabel"],"FULL TIME")
        self.assertIsNone(a["content-state"]["clock"])
        self.state["observed"]=self.now-1201
        self.assertIsNone(la.payload_for(self.state,"tr",self.now))
    def test_no_credentials_no_apns(self):
        with patch.dict("os.environ",{},clear=True):self.assertFalse(la.configured())
