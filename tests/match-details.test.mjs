import test from "node:test";
import assert from "node:assert/strict";
import {readableDetails,validMatchDetails,summarizeForm,statShare} from "../src/utils/matchDetails.ts";
const now=Date.parse("2027-01-02T15:00:00Z");
const d={source:"Highlightly",observedAt:"2027-01-02T14:50:00Z",state:"live",stats:[{key:"shots",home:0,away:3}],events:[],lineups:{}};
test("reported zero is valid, unknown and unsafe details do not appear",()=>{
 assert.ok(validMatchDetails(d));assert.ok(!validMatchDetails({...d,stats:[{key:"shots",home:null,away:3}]}));
 assert.equal(readableDetails({status:"live",details:d},now).stale,false);
 assert.equal(readableDetails({status:"live",details:{...d,observedAt:"2027-01-02T14:00:00Z"}},now).stale,true);
 assert.equal(readableDetails({status:"finished",details:d},now),null);
 assert.equal(readableDetails({status:"live",details:{...d,observedAt:"2027-01-02T16:00:00Z"}},now),null);
 assert.equal(statShare(0,3),0);assert.equal(statShare(0,0),.5);
});
test("form uses only observed results, not aggregate guesses",()=>{
 const x=summarizeForm([{teamScore:2,opponentScore:1},{teamScore:0,opponentScore:0},{teamScore:0,opponentScore:3}]);
 assert.deepEqual(x,{played:3,wins:1,draws:1,losses:1,goals:2,conceded:4,results:["W","D","L"]});
 assert.equal(summarizeForm([]),null);
});
