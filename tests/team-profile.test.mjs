import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {teamResults,teamUpcoming,headToHead,sanitizeAlertKinds,validFixturePayload,mergeInternationalFixtures} from "../src/utils/teamProfile.ts";
import {buildReminderPlan} from "../src/utils/reminderPlan.ts";
const now=Date.parse("2027-01-02T10:00:00Z");
const home={id:"a",name:"Takım A",shortName:"A",country:"TR"},away={id:"b",name:"Takım B",shortName:"B",country:"TR"};
const m={id:"first",league:"super_lig",homeTeam:home,awayTeam:away,kickoffUTC:"2027-01-03T12:00:00Z",channel:"TRT",status:"scheduled"};
const past={...m,id:"past",kickoffUTC:"2026-12-01T12:00:00Z",status:"finished",homeScore:2,awayScore:1};
const payload={season:"2026-2027",updatedAt:new Date(now).toISOString(),matches:[m,past]};
test("team profile includes verified prior results and future fixtures only",()=>{
 assert.deepEqual(teamUpcoming(payload,"a",now).map(r=>r.id),["first"]);
 assert.equal(teamResults(payload,"b",now)[0].result,"L");
 assert.equal(headToHead(payload,home,away,now)[0].teamScore,2);
 assert.equal(headToHead({...payload,matches:[m]},home,away,now).length,0);
});
test("opponent snapshot is reversed correctly and duplicate meetings are excluded",()=>{
 const recentResults={b:[{id:"old",opponent:home.name,homeAway:"away",teamScore:1,opponentScore:2,result:"L",league:"super_lig",kickoffUTC:past.kickoffUTC}]};
 assert.equal(headToHead({...payload,recentResults},home,away,now).length,1);
 const meeting=headToHead({...payload,matches:[m],recentResults},home,away,now)[0];
 assert.equal(meeting.homeAway,"home");assert.equal(meeting.teamScore,2);assert.equal(meeting.result,"W");
});
test("feed validation protects cache against empty duplicate and malformed fixtures",()=>{
 assert.equal(validFixturePayload(payload),true);
 assert.equal(validFixturePayload({...payload,matches:[]}),false);
 assert.equal(validFixturePayload({...payload,matches:[m,m]}),false);
 assert.equal(validFixturePayload({...payload,matches:[{...m,homeTeam:null}]}),false);
 assert.equal(validFixturePayload({...payload,recentResults:{a:null}}),false);
 assert.equal(validFixturePayload(JSON.parse(readFileSync(new URL("../data/matches.json",import.meta.url),"utf8"))),true);
});
test("alert preference migration and exact scheduled kickoff",()=>{
 assert.deepEqual(sanitizeAlertKinds(null),["start","score","end"]);
 assert.deepEqual(sanitizeAlertKinds([]),[]);
 assert.deepEqual(sanitizeAlertKinds(["score","score","unknown"]),["score"]);
 const plan=buildReminderPlan([m],["a"],[0],now);
 assert.equal(plan[0].at,Date.parse(m.kickoffUTC));
});

test("extra leagues preserve legacy fixture compatibility while ignoring invalid and duplicate rows",()=>{
 const foreign={...m,id:"pl-1",league:"premier_league"};
 const raw={...payload,internationalMatches:[foreign,{...foreign,id:"bad",homeTeam:null},m,foreign]};
 assert.equal(validFixturePayload(raw),true);
 assert.deepEqual(mergeInternationalFixtures(raw).matches.map(r=>r.id),["first","past","pl-1"]);
 assert.equal(validFixturePayload(mergeInternationalFixtures(raw)),true);
 assert.deepEqual(mergeInternationalFixtures(payload).matches,payload.matches);
});
