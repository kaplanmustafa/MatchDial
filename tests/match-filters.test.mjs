import test from "node:test";
import assert from "node:assert/strict";
import { activeFilterCount, applyMatchFilters, followedLeaguesApply, NO_FILTERS, startView } from "../src/utils/matchFilters.ts";

const match = (id, league, home, away, extra = {}) => ({
  id, league, homeTeam: { id: home, name: home, shortName: home }, awayTeam: { id: away, name: away, shortName: away },
  kickoffUTC: "2027-01-10T17:00:00Z", channel: "beIN Sports 1", isFreeToAir: false, status: "scheduled", ...extra,
});
const matches = [
  match("derby", "super_lig", "galatasaray", "fenerbahce"),
  match("free", "super_lig", "konyaspor", "rizespor", { channel: "TRT 1", isFreeToAir: true }),
  match("ucl", "champions_league", "galatasaray", "ajax", { channel: "tabii spor" }),
  match("uel", "europa_league", "roma", "ajax", { channel: "tabii spor" }),
];
const ctx = { prefs: { start: "all", featured: true, leagues: [] }, teamId: "galatasaray", favorites: ["ajax"], trackedIds: ["uel"] };
const ids = (patch, c = ctx) => applyMatchFilters(matches, { ...NO_FILTERS, ...patch }, c).map((m) => m.id);

test("each filter narrows the list on its own", () => {
  assert.deepEqual(ids({}), ["derby", "free", "ucl", "uel"]);
  assert.deepEqual(ids({ teams: "my_team" }), ["derby", "ucl"]);
  assert.deepEqual(ids({ teams: "favorites" }), ["ucl", "uel"]);
  assert.deepEqual(ids({ leagues: ["champions_league", "europa_league"] }), ["ucl", "uel"]);
  assert.deepEqual(ids({ channel: "trt" }), ["free", "ucl", "uel"]);
  assert.deepEqual(ids({ free: true }), ["free"]);
  assert.deepEqual(ids({ highlights: true }), ["derby"]);
  assert.deepEqual(ids({ tracked: true }), ["uel"]);
});
test("filters combine", () => {
  assert.deepEqual(ids({ teams: "favorites", leagues: ["europa_league"], channel: "trt" }), ["uel"]);
  assert.deepEqual(ids({ teams: "my_team", free: true }), []);
});
test("my team matches nothing without a selected team", () => {
  assert.deepEqual(ids({ teams: "my_team" }, { ...ctx, teamId: null }), []);
});
test("followed leagues yield to an explicit league or the user's team", () => {
  const followed = { ...ctx, prefs: { ...ctx.prefs, leagues: ["super_lig"] } };
  assert.deepEqual(ids({}, followed), ["derby", "free"]);
  assert.deepEqual(ids({ leagues: ["europa_league"] }, followed), ["uel"]);
  assert.deepEqual(ids({ teams: "my_team" }, followed), ["derby", "ucl"]);
  assert.equal(followedLeaguesApply(NO_FILTERS, followed.prefs), true);
  assert.equal(followedLeaguesApply(NO_FILTERS, ctx.prefs), false);
});
test("badge counts filter groups, not options", () => {
  assert.equal(activeFilterCount(NO_FILTERS), 0);
  assert.equal(activeFilterCount({ ...NO_FILTERS, leagues: ["super_lig", "serie_a"], free: true }), 2);
});
test("saved start preference maps to a tab and team filter", () => {
  assert.deepEqual(startView("today", true), { scope: "today", teams: "all" });
  assert.deepEqual(startView("favorites", false), { scope: "upcoming", teams: "favorites" });
  assert.deepEqual(startView("my_team", true), { scope: "upcoming", teams: "my_team" });
  assert.deepEqual(startView("my_team", false), { scope: "upcoming", teams: "all" });
});
