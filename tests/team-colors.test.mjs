import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KNOWN_TEAM_IDS, teamColors } from "../src/utils/teamColors.ts";

const luminance = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

test("every tile has valid colours, readable text and a visible stripe", () => {
  for (const id of KNOWN_TEAM_IDS) {
    const c = teamColors(id);
    assert.ok(c, id + " resolves");
    for (const value of Object.values(c)) assert.match(value, /^#[0-9A-F]{6}$/i, id);
    assert.ok(contrast(c.fill, c.text) >= 4.5, id + " text contrast");
    assert.notEqual(c.fill, c.stripe, id);
  }
});
test("both feed spellings of a team share one tile", () => {
  assert.deepEqual(teamColors("istanbul-bb"), teamColors("basaksehir"));
  assert.deepEqual(teamColors("psg"), teamColors("paris-saint-germain"));
});
test("unknown teams fall back to the neutral tile", () => {
  for (const id of ["new-club", "", "constructor", "__proto__"]) assert.equal(teamColors(id), null);
});
test("all Super Lig teams have colours", () => {
  const { standings } = JSON.parse(readFileSync(new URL("../data/team_context.json", import.meta.url), "utf8"));
  for (const row of Object.values(standings)) assert.ok(teamColors(row.teamId), row.teamId);
});
