import type { LeagueKey, MatchItem } from "../types/match";
export type FixtureFilter = "all" | "my_team" | "favorites" | "today" | "free" | "live" | "results" | LeagueKey;

export function normalizeFixtureText(value: string): string {
  return value.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g,"i");
}
export function istanbulDay(value: string | number): string {
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? new Date(time + 10800000).toISOString().slice(0, 10) : "";
}
export function upcomingFixtures(matches: MatchItem[], now: number): MatchItem[] {
  return matches.filter(m => {
    const kickoff = Date.parse(m.kickoffUTC);
    return Number.isFinite(kickoff) && m.status !== "finished" &&
      kickoff >= now - (m.status === "live" ? 4 : 2) * 3600000;
  }).sort((a,b) => Date.parse(a.kickoffUTC) - Date.parse(b.kickoffUTC));
}
export function filterFixtures(matches: MatchItem[], opts: {
  filter: FixtureFilter; selectedTeamId: string | null; favorites: string[];
  query: string; now: number; featuredId?: string; leagueName: (league: LeagueKey) => string;
}): MatchItem[] {
  const q = normalizeFixtureText(opts.query.trim());
  const {filter, selectedTeamId, featuredId} = opts;
  const favoriteIds = new Set(opts.favorites);
  return matches.filter(m => {
    if (featuredId === m.id) return false;
    if (filter === "my_team" && (!selectedTeamId || (m.homeTeam.id !== selectedTeamId && m.awayTeam.id !== selectedTeamId))) return false;
    if (filter === "favorites" && !favoriteIds.has(m.homeTeam.id) && !favoriteIds.has(m.awayTeam.id)) return false;
    if (filter === "today" && istanbulDay(m.kickoffUTC) !== istanbulDay(opts.now)) return false;
    if (filter === "free" && m.isFreeToAir !== true) return false;
    if (!["all","my_team","favorites","today","free","live","results"].includes(filter) && m.league !== filter) return false;
    return !q || [m.homeTeam.name,m.awayTeam.name,m.homeTeam.shortName,m.awayTeam.shortName,m.channel,opts.leagueName(m.league)].some(value => normalizeFixtureText(value).includes(q));
  });
}

export type CalendarMode = "list" | "week" | "month";
export function calendarDays(anchor:string,mode:CalendarMode):string[]{
  const d=new Date(anchor+"T00:00:00Z");
  if(mode==="list"||!Number.isFinite(d.getTime()))return [];
  let count=7;
  if(mode==="week"){d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));}
  else {d.setUTCDate(1);count=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();}
  return Array.from({length:count},(_,i)=>new Date(d.getTime()+i*86400000).toISOString().slice(0,10));
}
export function shiftCalendar(anchor:string,mode:CalendarMode,delta:number):string{
  const days=calendarDays(anchor,mode);
  if(!days.length)return anchor;
  const d=new Date(days[0]+"T00:00:00Z");
  if(mode==="week")d.setUTCDate(d.getUTCDate()+delta*7);
  else d.setUTCMonth(d.getUTCMonth()+delta);
  return d.toISOString().slice(0,10);
}
export function calendarFixtures(matches:MatchItem[],mode:CalendarMode,anchor:string,day:string|null):MatchItem[]{
  if(mode==="list")return matches;
  const dates=new Set(calendarDays(anchor,mode));
  return matches.filter(m=>{const date=istanbulDay(m.kickoffUTC);return dates.has(date)&&(!day||date===day);});
}
