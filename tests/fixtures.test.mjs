import test from "node:test";
import assert from "node:assert/strict";
import { filterFixtures, upcomingFixtures, istanbulDay } from "../src/utils/fixtures.ts";

const now = Date.parse("2027-01-01T20:00:00Z"); // 23:00 in Istanbul
const team = (id, name = id) => ({ id, name, shortName: id, country: "TR" });
const fixture = (id, kickoffUTC, fields = {}) => ({
  id, kickoffUTC, league: "super_lig", homeTeam: team("gal", "Galatasaray"),
  awayTeam: team("bjk", "Beşiktaş"), channel: "TRT", isFreeToAir: true, status: "scheduled", ...fields,
});
const first = fixture("a","2027-01-01T20:30:00Z");
const tomorrow = fixture("b","2027-01-01T21:30:00Z", { homeTeam: team("fb","Fenerbahçe"), awayTeam: team("kon","Konyaspor"), isFreeToAir:false });
const data = [first,tomorrow];
const opts = { filter:"all",selectedTeamId:"gal",favorites:["gal"],query:"",now,leagueName:()=> "Süper Lig" };
const ids = (matches) => matches.map(m=>m.id);
test("all matches and selected-team scope are distinct", () => {
  assert.deepEqual(ids(filterFixtures(data, opts)), ["a","b"]);
  assert.deepEqual(ids(filterFixtures(data, {...opts,filter:"my_team"})), ["a"]);
});
test("today uses Istanbul midnight; free-to-air and accent-insensitive search work", () => {
  assert.equal(istanbulDay(tomorrow.kickoffUTC), "2027-01-02");
  assert.deepEqual(ids(filterFixtures(data,{...opts,filter:"today"})), ["a"]);
  assert.deepEqual(ids(filterFixtures(data,{...opts,filter:"free",query:"besiktas"})), ["a"]);
  assert.deepEqual(ids(filterFixtures(data,{...opts,filter:"free",query:"fenerbahce"})), []);
});
test("finished, invalid and stale fixtures are excluded; active games can remain", () => {
  const expired = fixture("old", "2027-01-01T16:00:00Z");
  const live = fixture("live", "2027-01-01T17:00:00Z", { status:"live" });
  const finished = fixture("done", "2027-01-01T19:00:00Z", { status:"finished" });
  const invalid = fixture("bad", "invalid");
  assert.deepEqual(ids(upcomingFixtures([first,expired,live,finished,invalid],now)), ["live","a"]);
});
