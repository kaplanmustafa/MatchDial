import type {LeagueKey,MatchItem} from "../types/match";
export const HOME_SCOPES=["all","favorites","today","my_team"] as const;
export const HOME_LEAGUES:LeagueKey[]=["super_lig","champions_league","europa_league","conference_league","turkish_cup","super_cup","premier_league","la_liga","bundesliga","serie_a","ligue_1"];
export type HomeScope=typeof HOME_SCOPES[number];
export type HomePreferences={start:HomeScope;featured:boolean;leagues:LeagueKey[]};
export const DEFAULT_HOME:HomePreferences={start:"all",featured:true,leagues:[]};
export function sanitizeHomePreferences(raw:unknown):HomePreferences{
 const v=raw as Partial<HomePreferences>|null;
 return {start:HOME_SCOPES.includes(v?.start as HomeScope)?v!.start!:DEFAULT_HOME.start,featured:typeof v?.featured==="boolean"?v.featured:true,
 leagues:Array.isArray(v?.leagues)?[...new Set(v.leagues.filter(l=>HOME_LEAGUES.includes(l)))]:[]};
}
export function homeMatches(matches:MatchItem[],prefs:HomePreferences,filter:string){
 return prefs.leagues.length>0&&["all","favorites","today","live","results","free"].includes(filter)?matches.filter(m=>prefs.leagues.includes(m.league)):matches;
}
export function shortcutRoute(url:string):"next"|"standings"|null{
 const path=url.replace(/\/$/,"");
 return path==="matchdial://next"?"next":path==="matchdial://standings"?"standings":null;
}


export function activityMatchRoute(url:string):string|null {
  const match=/^matchdial:\/\/match\/([A-Za-z0-9_-]{1,160})\/?$/.exec(url);
  return match?.[1]??null;
}
