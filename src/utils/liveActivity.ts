import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";
import type { MatchItem } from "../types/match";
import { t, type LanguageCode } from "../i18n/translations";
import { experienceLabel } from "../i18n/experienceLabels";

type NativeLive = {isEnabled():boolean;remoteStatus?():Promise<string>;activeMatchId():string|null;start(json:string):Promise<string>;update(json:string):Promise<void>;stop(id:string):Promise<void>};
const native=Platform.OS==="ios"?requireOptionalNativeModule<NativeLive>("MatchDialLiveActivity"):null;
export function liveAvailable(){return !!native?.isEnabled()}
export function activeLiveMatch(){return native?.activeMatchId()??null}
export function canStartLive(match:MatchItem,now:number){
  const remaining=Date.parse(match.kickoffUTC)-now;
  return liveAvailable()&&Number.isFinite(remaining)&&Math.abs(remaining)<=4*3600000&&(!match.status||["scheduled","live"].includes(match.status));
}
export async function liveRemoteStatus(){return await native?.remoteStatus?.()??"local"}
function input(match:MatchItem,updatedAt:string,lang:LanguageCode,remote:boolean){
  return JSON.stringify({remote,statusLabel:match.status==="finished"?t(lang,"finished"):match.status==="live"?t(lang,"live"):null,clock:match.displayClock??null,id:match.id,home:match.homeTeam.name,away:match.awayTeam.name,homeShort:match.homeTeam.shortName,awayShort:match.awayTeam.shortName,kickoffMs:Date.parse(match.kickoffUTC),updatedAtMs:Date.parse(match.status==="live"?(match.scoreUpdatedAt??""):updatedAt)||0,status:match.status||"scheduled",score:match.homeScore!=null&&match.awayScore!=null?match.homeScore+"–"+match.awayScore:null,staleLabel:experienceLabel(lang,"stale"),kickoffLabel:experienceLabel(lang,"waiting")});
}
export async function startLiveMatch(match:MatchItem,updatedAt:string,lang:LanguageCode,remote=false){if(!native)throw new Error("Unavailable");await native.start(input(match,updatedAt,lang,remote))}
export async function updateLiveMatch(match:MatchItem,updatedAt:string,lang:LanguageCode,remote=false){await native?.update(input(match,updatedAt,lang,remote))}
export async function stopLiveMatch(id:string){await native?.stop(id)}

