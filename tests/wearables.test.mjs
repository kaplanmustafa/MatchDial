import test from "node:test";
import assert from "node:assert/strict";
import {sanitizeWatchBrand,watchMatchTitle,watchReminderBody} from "../src/utils/watchNotifications.ts";
import {sanitizeHomePreferences,homeMatches,shortcutRoute} from "../src/utils/homePreferences.ts";
const match={homeTeam:{name:"Galatasaray",shortName:"GS"},awayTeam:{name:"Fenerbahçe",shortName:"FB"},league:"super_lig",kickoffUTC:"2027-01-05T17:00:00Z",channel:"beIN Sports"};
test("watch reminder contains brief teams, Turkey kickoff time and real channel",()=>{
 assert.equal(watchMatchTitle(match),"MatchDial · GS – FB");
 const result=watchReminderBody(match,"tr","1 saat kaldı");
 assert.match(result,/20:00/);assert.match(result,/beIN Sports/);assert.match(result,/1 saat kaldı/);
 assert.equal(sanitizeWatchBrand("huawei"),"huawei");assert.equal(sanitizeWatchBrand("unknown"),"other");
});
test("home preferences validate stored data and explicitly scoped filters override league preference",()=>{
 const prefs=sanitizeHomePreferences({start:"favorites",featured:false,leagues:["super_lig","super_lig","invalid"]});
 assert.deepEqual(prefs,{start:"favorites",featured:false,leagues:["super_lig"]});
 const cup={...match,league:"turkish_cup"};
 assert.equal(homeMatches([match,cup],prefs,"all").length,1);
 assert.equal(homeMatches([match,cup],prefs,"turkish_cup").length,2);
 assert.deepEqual(sanitizeHomePreferences(null),{start:"all",featured:true,leagues:[]});
});
test("shortcut routing accepts only two known routes",()=>{
 assert.equal(shortcutRoute("matchdial://next"),"next");
 assert.equal(shortcutRoute("matchdial://standings/"),"standings");
 assert.equal(shortcutRoute("matchdial://next/unknown"),null);
 assert.equal(shortcutRoute("https://example.org/next"),null);
});
