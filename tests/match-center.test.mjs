import test from "node:test";
import assert from "node:assert/strict";
import {isLive,hasScore,scoreEvents,withTeamContext,recentFinished,teamForm} from "../src/utils/matchCenter.ts";
import {readFileSync} from "node:fs";
const now=Date.parse("2027-01-02T15:00:00Z");
const base={id:"m",homeTeam:{id:"galatasaray"},awayTeam:{id:"besiktas"},kickoffUTC:"2027-01-02T14:00:00Z",status:"live",homeScore:1,awayScore:0,scoreUpdatedAt:"2027-01-02T14:55:00Z"};
test("live requires per-match freshness, never global feed timestamp",()=>{
 assert.equal(isLive(base,now),true);assert.equal(hasScore(base,now),true);
 for(const bad of [undefined,"2027-01-02T14:00:00Z","2027-01-02T16:00:00Z"])assert.equal(isLive({...base,scoreUpdatedAt:bad},now),false);
 assert.equal(hasScore({...base,homeScore:-1},now),false);
});
test("only verified changes from known favorite fixtures trigger notifications",()=>{
 assert.equal(scoreEvents([base],[{...base,homeScore:2}],["galatasaray"],now)[0].kind,"score");
 assert.equal(scoreEvents([{...base,status:"scheduled"}],[base],["galatasaray"],now)[0].kind,"start");
 assert.equal(scoreEvents([base],[{...base,status:"finished"}],["galatasaray"],now)[0].kind,"end");
 assert.deepEqual(scoreEvents([base],[base],["galatasaray"],now),[]);
 assert.deepEqual(scoreEvents([],[base],["galatasaray"],now),[]);
 assert.deepEqual(scoreEvents([base],[{...base,homeScore:2}],[],now),[]);
 assert.deepEqual(scoreEvents([base],[{...base,homeScore:2,scoreUpdatedAt:undefined}],["galatasaray"],now),[]);
});
test("official team snapshot fills missing data only for its season",()=>{
 const snap=JSON.parse(readFileSync(new URL("../data/team_context.json",import.meta.url),"utf8"));
 const p={season:snap.season,matches:[],updatedAt:"2027-01-02T12:00:00Z"};
 assert.equal(Object.keys(snap.standings).length,18);
 assert.equal(Object.keys(snap.recentResults).length,18);
 assert.equal(teamForm(withTeamContext(p,snap),"galatasaray").length,5);
 assert.equal(withTeamContext({...p,season:"different"},snap).standings,undefined);
 assert.equal(recentFinished([{...base,status:"finished"}],now).length,1);
});
