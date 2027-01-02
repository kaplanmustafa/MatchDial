import type { MatchDetails, MatchItem, TeamRecentResult } from "../types/match";

const keys=["possession","shots","onTarget","corners","fouls","yellow","red","offsides"];
const kinds=["goal","ownGoal","yellow","red","substitution"];
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const str=(v:unknown,max:number)=>typeof v==="string"&&v.trim().length>0&&v.length<=max;
const count=(v:unknown,max:number)=>typeof v==="number"&&Number.isInteger(v)&&v>=0&&v<=max;
export function validMatchDetails(value:unknown):value is MatchDetails {
  if(!record(value)||value.source!=="Highlightly"||typeof value.observedAt!=="string"||!Number.isFinite(Date.parse(value.observedAt))||!["scheduled","live","finished"].includes(String(value.state)))return false;
  if(!Array.isArray(value.stats)||value.stats.length>keys.length||!value.stats.every(s=>record(s)&&keys.includes(String(s.key))&&count(s.home,s.key==="possession"?100:200)&&count(s.away,s.key==="possession"?100:200)))return false;
  if(new Set(value.stats.map(s=>s.key)).size!==value.stats.length)return false;
  if(!Array.isArray(value.events)||value.events.length>100||!value.events.every(e=>record(e)&&kinds.includes(String(e.kind))&&["home","away"].includes(String(e.side))&&typeof e.minute==="string"&&/^\d{1,3}(?:\+\d{1,2})?['’′]?$/.test(e.minute)&&(e.player===undefined||str(e.player,220))))return false;
  if(!record(value.lineups)||!Object.entries(value.lineups).every(([side,rows])=>["home","away"].includes(side)&&Array.isArray(rows)&&rows.length===11&&rows.every(p=>record(p)&&str(p.name,100)&&(p.number===undefined||typeof p.number==="string"&&/^\d{1,4}$/.test(p.number)))))return false;
  return true;
}
export function readableDetails(match:MatchItem,now:number){
  const d=match.details;
  if(!validMatchDetails(d)||Date.parse(d.observedAt)>now+60000)return null;
  // Do not present pre-match or live partial data as the final result.
  if(match.status==="finished"&&d.state!=="finished")return null;
  if(match.status==="scheduled"&&d.state!=="scheduled")return null;
  return {details:d,stale:d.state!=="finished"&&now-Date.parse(d.observedAt)>20*60000};
}
export function summarizeForm(rows:TeamRecentResult[]){
  const items=rows.filter(r=>count(r.teamScore,99)&&count(r.opponentScore,99)).slice(0,5);
  if(!items.length)return null;
  const wins=items.filter(r=>r.teamScore>r.opponentScore).length;
  const draws=items.filter(r=>r.teamScore===r.opponentScore).length;
  return {played:items.length,wins,draws,losses:items.length-wins-draws,
    goals:items.reduce((n,r)=>n+r.teamScore,0), conceded:items.reduce((n,r)=>n+r.opponentScore,0),
    results:items.map(r=>r.teamScore>r.opponentScore?"W":r.teamScore===r.opponentScore?"D":"L")};
}
export function statShare(home:number,away:number){return home+away>0?home/(home+away):0.5}
