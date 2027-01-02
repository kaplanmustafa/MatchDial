import type {MatchItem} from "../types/match";
import type {LanguageCode} from "../i18n/translations";
export const WATCH_BRANDS=["huawei","apple","garmin","samsung","other"] as const;
export type WatchBrand=typeof WATCH_BRANDS[number];
export const WATCH_NOTICE_VERSION=3;
export function sanitizeWatchBrand(value:unknown):WatchBrand {return WATCH_BRANDS.includes(value as WatchBrand)?value as WatchBrand:"other"}
export function watchMatchTime(iso:string,lang:LanguageCode):string {
  const date=new Date(iso);if(!Number.isFinite(date.getTime()))return "";
  try{return new Intl.DateTimeFormat(lang,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Europe/Istanbul"}).format(date)+" TR";}
  catch{return new Date(date.getTime()+10800000).toISOString().slice(0,16).replace("T"," ")+" TR"}
}
export function watchMatchTitle(match:MatchItem):string {
  return "MatchDial · "+(match.homeTeam.shortName||match.homeTeam.name)+" – "+(match.awayTeam.shortName||match.awayTeam.name);
}
export function watchReminderBody(match:MatchItem,lang:LanguageCode,lead:string):string {
  return [lead,watchMatchTime(match.kickoffUTC,lang),match.channel].filter(Boolean).join(" · ");
}
