import type { MatchItem, MatchesPayload, TeamRecentResult, TeamStanding } from "../types/match";

export const SCORE_FRESH_MS = 20 * 60_000;
export function scoreIsFresh(match: MatchItem, now: number): boolean {
  const observed = Date.parse(match.scoreUpdatedAt ?? "");
  return Number.isFinite(observed) && observed <= now + 60_000 && now - observed <= SCORE_FRESH_MS;
}
export function isLive(match: MatchItem, now: number): boolean {
  const kickoff = Date.parse(match.kickoffUTC);
  return match.status === "live" && Number.isFinite(kickoff) && kickoff <= now + 60_000 &&
    now - kickoff <= 4 * 3600_000 && scoreIsFresh(match, now);
}
export function hasScore(match: MatchItem, now: number): boolean {
  return (match.status === "finished" || isLive(match, now)) &&
    Number.isInteger(match.homeScore) && Number.isInteger(match.awayScore) &&
    (match.homeScore as number) >= 0 && (match.awayScore as number) >= 0;
}
export function recentFinished(matches: MatchItem[], now: number) {
  return matches.filter(m=>m.status==="finished" && hasScore(m,now) && Date.parse(m.kickoffUTC)<=now &&
    Date.parse(m.kickoffUTC)>=now-18*3600_000).sort((a,b)=>Date.parse(b.kickoffUTC)-Date.parse(a.kickoffUTC));
}
export function liveWindow(matches: MatchItem[], now: number): boolean {
  return matches.some(m=>m.status!=="finished" && Date.parse(m.kickoffUTC)>=now-4*3600_000 &&
    Date.parse(m.kickoffUTC)<=now+15*60_000);
}
type ContextSnapshot = {season:string;asOf:string;source:string;recentResults:Record<string,TeamRecentResult[]>;standings:Record<string,TeamStanding>};
export function withTeamContext(payload:MatchesPayload, snapshot:ContextSnapshot):MatchesPayload {
  if (payload.season !== snapshot.season) return payload;
  const hasRecent = Object.values(payload.recentResults??{}).some(r=>r.length>0);
  const hasStanding = Object.values(payload.standings??{}).some(s=>s.rank>0);
  if (hasRecent && hasStanding) return payload;
  return {...payload,
    recentResults:hasRecent?payload.recentResults:snapshot.recentResults,
    standings:hasStanding?payload.standings:snapshot.standings,
    contextAsOf:payload.contextAsOf??snapshot.asOf,
    contextSource:hasRecent||hasStanding?(payload.contextSource?payload.contextSource+" / "+snapshot.source:snapshot.source+" / other"):snapshot.source};
}
export function teamForm(payload:MatchesPayload,id:string):TeamRecentResult[] {
  return [...(payload.recentResults?.[id]??[])].sort((a,b)=>Date.parse(a.kickoffUTC)-Date.parse(b.kickoffUTC)).slice(-5);
}
export function teamStanding(payload:MatchesPayload,id:string):TeamStanding|undefined {
  const row=payload.standings?.[id]; return row && Number.isInteger(row.rank) && row.rank>0 ? row : undefined;
}
export type ScoreEvent = {match:MatchItem;kind:"start"|"score"|"end"};
export function scoreEvents(previous:MatchItem[],next:MatchItem[],favorites:string[],now:number):ScoreEvent[]{
  const byId=new Map(previous.map(m=>[m.id,m])), favs=new Set(favorites), events:ScoreEvent[]=[];
  for(const m of next){
    const old=byId.get(m.id);
    if(!old||!scoreIsFresh(m,now)||!favs.has(m.homeTeam.id)&&!favs.has(m.awayTeam.id))continue;
    if(Date.parse(m.kickoffUTC)>now || Date.parse(m.kickoffUTC)<now-4*3600_000)continue;
    if(m.status==="finished"&&old.status==="live"&&hasScore(m,now))events.push({match:m,kind:"end"});
    else if(isLive(m,now)&&(!old.status||old.status==="scheduled"))events.push({match:m,kind:"start"});
    else if(isLive(m,now)&&isLive(old,now)&&hasScore(m,now)&&hasScore(old,now)&&
      (old.homeScore!==m.homeScore||old.awayScore!==m.awayScore))events.push({match:m,kind:"score"});
  }
  return events;
}
