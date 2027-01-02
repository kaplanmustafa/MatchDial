import type { MatchItem, MatchesPayload, TeamInfo, TeamRecentResult } from "../types/match";

export const ALERT_KINDS = ["start", "score", "end"] as const;
export type AlertKind = typeof ALERT_KINDS[number];
export function sanitizeAlertKinds(value:unknown):AlertKind[] {
  return Array.isArray(value) ? ALERT_KINDS.filter(k=>value.includes(k)) : [...ALERT_KINDS];
}
const validScore=(value:unknown):value is number => typeof value==="number" && Number.isInteger(value) && value>=0;
const scorePair=(m:MatchItem)=>validScore(m.homeScore)&&validScore(m.awayScore);
const involved=(m:MatchItem,id:string)=>m.homeTeam.id===id||m.awayTeam.id===id;
const normalize=(s:string)=>s.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i").trim();
const day=(iso:string)=>new Date(Date.parse(iso)+10800000).toISOString().slice(0,10);
export function teamUpcoming(payload:MatchesPayload,id:string,now:number) {
  return payload.matches.filter(m=>involved(m,id)&&(!m.status||m.status==="scheduled")&&Date.parse(m.kickoffUTC)>now)
    .sort((a,b)=>Date.parse(a.kickoffUTC)-Date.parse(b.kickoffUTC)).slice(0,5);
}
export function teamResults(payload:MatchesPayload,id:string,now:number):TeamRecentResult[] {
  const rows:TeamRecentResult[]=(payload.recentResults?.[id]??[]).filter(r=>validScore(r.teamScore)&&validScore(r.opponentScore)&&Date.parse(r.kickoffUTC)<=now);
  const result=(a:number,b:number):"W"|"D"|"L"=>a>b?"W":a<b?"L":"D";
  for(const m of payload.matches){
    if(!involved(m,id)||m.status!=="finished"||!scorePair(m)||!(Date.parse(m.kickoffUTC)<=now))continue;
    const home=m.homeTeam.id===id, a=(home?m.homeScore:m.awayScore)!, b=(home?m.awayScore:m.homeScore)!;
    const opponent=home?m.awayTeam.name:m.homeTeam.name;
    rows.push({id:m.id,opponent,homeAway:home?"home":"away",teamScore:a,opponentScore:b,result:result(a,b),kickoffUTC:m.kickoffUTC,league:m.league});
  }
  const unique=new Map<string,TeamRecentResult>();
  for(const r of rows)unique.set([day(r.kickoffUTC),normalize(r.opponent),r.league,r.homeAway].join("|"),r);
  return [...unique.values()].sort((a,b)=>Date.parse(b.kickoffUTC)-Date.parse(a.kickoffUTC)).slice(0,5);
}
export function headToHead(payload:MatchesPayload,home:TeamInfo,away:TeamInfo,now:number){
  const hits=teamResults(payload,home.id,now).filter(r=>normalize(r.opponent)===normalize(away.name));
  for(const r of teamResults(payload,away.id,now)){
    if(normalize(r.opponent)!==normalize(home.name))continue;
    const reversed:TeamRecentResult={...r,opponent:away.name,homeAway:r.homeAway==="home"?"away":"home",teamScore:r.opponentScore,opponentScore:r.teamScore,result:r.result==="W"?"L":r.result==="L"?"W":"D"};
    if(!hits.some(h=>day(h.kickoffUTC)===day(r.kickoffUTC)&&h.league===r.league))hits.push(reversed);
  }
  return hits.sort((a,b)=>Date.parse(b.kickoffUTC)-Date.parse(a.kickoffUTC)).slice(0,5);
}
// Reject incomplete fixture responses before replacing a usable cache.
export function validFixturePayload(value:unknown):value is MatchesPayload {
  if(!value||typeof value!=="object")return false;
  const p=value as MatchesPayload;
  const team=(v:TeamInfo)=>!!v&&[v.id,v.name,v.shortName,v.country].every(s=>typeof s==="string")&&!!v.id&&!!v.name;
  const leagues=["super_lig","champions_league","europa_league","conference_league","turkish_cup","super_cup","premier_league","la_liga","bundesliga","serie_a","ligue_1"];
  if(typeof p.season!=="string"||!Number.isFinite(Date.parse(p.updatedAt))||!Array.isArray(p.matches)||!p.matches.length)return false;
  const records=(v:unknown)=>v!==null&&typeof v==="object"&&!Array.isArray(v);
  if(p.recentResults!==undefined&&(!records(p.recentResults)||!Object.values(p.recentResults).every(rows=>Array.isArray(rows)&&rows.every(r=>r&&typeof r.id==="string"&&typeof r.opponent==="string"&&["home","away"].includes(r.homeAway)&&["W","D","L"].includes(r.result)&&validScore(r.teamScore)&&validScore(r.opponentScore)&&typeof r.league==="string"&&Number.isFinite(Date.parse(r.kickoffUTC))))))return false;
  if(p.standings!==undefined&&(!records(p.standings)||!Object.values(p.standings).every(r=>r&&typeof r.teamId==="string"&&typeof r.name==="string"&&[r.rank,r.played,r.points,r.wins,r.draws,r.losses].every(validScore))))return false;
  const ids=new Set<string>();
  return p.matches.every(m=>{
    if(!m||typeof m.id!=="string"||!m.id||ids.has(m.id)||!team(m.homeTeam)||!team(m.awayTeam)||typeof m.channel!=="string"||!leagues.includes(m.league)||!Number.isFinite(Date.parse(m.kickoffUTC)))return false;
    ids.add(m.id);return true;
  });
}

// Optional expansion cannot invalidate an otherwise usable legacy snapshot.
export function mergeInternationalFixtures(payload:MatchesPayload):MatchesPayload {
  const {internationalMatches,...legacy}=payload;
  if(!Array.isArray(internationalMatches))return legacy;
  const allowed=new Set<string>(["premier_league","la_liga","bundesliga","serie_a","ligue_1"]);
  const ids=new Set(legacy.matches.map(m=>m.id));
  const added=internationalMatches.filter(m=>{
    if(!m||!allowed.has(m.league)||ids.has(m.id)||!validFixturePayload({...legacy,matches:[m],recentResults:undefined,standings:undefined}))return false;
    ids.add(m.id);return true;
  });
  return {...legacy,matches:[...legacy.matches,...added]};
}
