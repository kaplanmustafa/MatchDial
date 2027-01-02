"""HTTP boundaries with fake dependencies; never contacts Expo or Neon."""
import unittest
from unittest.mock import patch, MagicMock
import app as service

class Routes(unittest.TestCase):
    def setUp(self): self.client=service.app.test_client()
    def test_missing_auth_rejected_before_db(self):
        with patch.object(service,"db") as db:
            for method,path in [("post","/v1/challenges"),("post","/v1/confirm"),("put","/v1/installation"),("delete","/v1/installation"),("put","/v1/live-activity"),("delete","/v1/live-activity"),("post","/internal/tick")]:
                self.assertEqual(getattr(self.client,method)(path,json={}).status_code,401)
            db.assert_not_called()
    def test_live_registration_fails_closed_without_apns(self):
        with patch.object(service.la,"configured",return_value=False),patch.object(service,"db") as db:
            res=self.client.put("/v1/live-activity",headers={"Authorization":"Bearer "+"a"*64},json={"activityId":"test-id","matchId":"match-id","token":"b"*64})
            self.assertEqual(res.status_code,503);db.assert_not_called()
    def test_bad_preferences_rejected(self):
        with patch.object(service,"db") as db:
            res=self.client.post("/v1/challenges",headers={"Authorization":"Bearer "+"a"*64},json={"token":"ExpoPushToken[synthetic_test]","teams":["gs"],"kinds":["goal"],"lang":"tr"})
            self.assertEqual(res.status_code,400);db.assert_not_called()
    def test_forged_worker_claim_rejected(self):
        with patch.object(service.JWKS,"get_signing_key_from_jwt") as key,patch.object(service.jwt,"decode",return_value={"repository":"wrong/repo"}),patch.object(service,"enqueue") as enqueue:
            key.return_value.key="fake"
            self.assertEqual(self.client.post("/internal/tick",headers={"Authorization":"Bearer bogus"},json={}).status_code,401)
            enqueue.assert_not_called()
    def test_optout_only_uses_hash(self):
        with patch.object(service,"db") as db:
            c=db.return_value.__enter__.return_value
            res=self.client.delete("/v1/installation",headers={"Authorization":"Bearer "+"a"*64})
            self.assertEqual(res.status_code,200)
            self.assertEqual(c.execute.call_count,2)
            for call in c.execute.call_args_list:self.assertEqual(call.args[1],(service.digest("a"*64),))
class Fixtures(unittest.TestCase):
    def setUp(self):
        self.client=service.app.test_client();service.feed.body=None;service.last_check=0.0
        self.body=dict(matches=[dict(id="hl-1")],internationalMatches=[])
    def test_stored_copy_is_served_with_revalidation(self):
        with patch.object(service,"refresh_feed",return_value=0) as refresh,patch.object(service.feed,"payload",return_value=self.body) as build:
            first=self.client.get("/v1/matches",headers={"Accept-Encoding":"gzip"})
            self.assertEqual((first.status_code,first.headers["Content-Encoding"]),(200,"gzip"))
            plain=self.client.get("/v1/matches");self.assertEqual(plain.get_json(),self.body)
            same=self.client.get("/v1/matches",headers={"If-None-Match":first.headers["ETag"]})
            self.assertEqual((same.status_code,same.data),(304,b""))
            # A crowd of readers triggers one check and one build.
            self.assertEqual((refresh.call_count,build.call_count),(1,1))
    def test_empty_store_is_not_served_as_data(self):
        with patch.object(service,"refresh_feed",return_value=0),patch.object(service.feed,"payload",return_value=dict(matches=[],internationalMatches=[])):
            self.assertEqual(self.client.get("/v1/matches").status_code,503)
    def test_no_key_means_no_request(self):
        with patch.dict("os.environ",clear=True),patch.object(service.feed,"refresh") as refresh:
            self.assertEqual(service.refresh_feed(5),0);refresh.assert_not_called()
if __name__=="__main__":unittest.main()
