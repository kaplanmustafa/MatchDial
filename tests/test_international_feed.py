import unittest, sys, tempfile, json
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import update_matches as updater

class InternationalFeed(unittest.TestCase):
    def test_legacy_and_international_are_separate_and_round_trip(self):
        legacy={"id":"a","league":"super_lig"}
        international={"id":"b","league":"premier_league"}
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/"matches.json"
            with patch.object(updater,"DATA_PATH",path):
                updater.write_matches({"matches":[legacy,international],"season":"test"})
                raw=json.loads(path.read_text(encoding="utf-8"))
                self.assertEqual(raw["matches"],[legacy])
                self.assertEqual(raw["internationalMatches"],[international])
                self.assertEqual(updater.load_existing_data()["matches"],[legacy,international])
                with self.assertRaises(ValueError):
                    updater.write_matches({"matches":[international]})
    def test_league_provider_mapping(self):
        self.assertEqual(set(updater.INTERNATIONAL_LEAGUES),set(updater.ESPN_LEAGUES)&updater.INTERNATIONAL_LEAGUES)
        self.assertEqual(set(updater.INTERNATIONAL_LEAGUES),set(updater.THESPORTSDB_LEAGUES)&updater.INTERNATIONAL_LEAGUES)
