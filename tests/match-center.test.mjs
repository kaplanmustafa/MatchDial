import test from "node:test";
import assert from "node:assert/strict";
import {isLive,hasScore,scoreEvents,recentFinished,teamForm} from "../src/utils/matchCenter.ts";
import {carryTrackedIds} from "../src/utils/matchHighlights.ts";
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
test("form reads the server feed and recent results stay visible",()=>{
 const row=i=>({id:"r"+i,opponent:"X",homeAway:"home",teamScore:1,opponentScore:0,result:"W",kickoffUTC:`2026-12-0${i}T12:00:00Z`,league:"super_lig"});
 const p={season:"2026-2027",matches:[],updatedAt:"2027-01-02T12:00:00Z",recentResults:{galatasaray:[1,2,3,4,5,6].map(row)}};
 assert.deepEqual(teamForm(p,"galatasaray").map(r=>r.id),["r2","r3","r4","r5","r6"]);
 assert.equal(recentFinished([{...base,status:"finished"}],now).length,1);
});
test("followed matches survive a change of data source",()=>{
 const m=(id,home,away,kickoffUTC="2027-01-04T17:30:00Z",league="super_cup")=>({id,league,kickoffUTC,homeTeam:{id:home},awayTeam:{id:away}});
 const before=[m("old-1","galatasaray","konyaspor"),m("old-2","amed-sfk","istanbul-bb"),m("old-3","goztepe","besiktas")];
 const after=[m("hl-1","galatasaray","konyaspor","2027-01-04T18:00:00Z"),m("hl-2","amedspor","basaksehir"),m("hl-3","goztepe","besiktas","2027-03-04T18:00:00Z"),m("hl-4","konyaspor","galatasaray")];
 assert.deepEqual(carryTrackedIds(["old-1","old-2","old-3","gone"],before,after),["hl-1","hl-2","old-3","gone"]);
 const same=["hl-1"];assert.equal(carryTrackedIds(same,before,after),same);
 const unknown=["gone"];assert.equal(carryTrackedIds(unknown,before,after),unknown);
});
