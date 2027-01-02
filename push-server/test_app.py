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
if __name__=="__main__":unittest.main()
