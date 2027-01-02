import * as Notifications from "expo-notifications";
import type { ScoreEvent } from "./matchCenter";
import type { LanguageCode } from "../i18n/translations";
import { watchMatchTitle,watchMatchTime } from "./watchNotifications";
import { centerLabel } from "../i18n/centerLabels";
export async function showForegroundScoreAlerts(events: ScoreEvent[],lang:LanguageCode) {
  if(!events.length)return;
  const p=await Notifications.getPermissionsAsync();
  if(!p.granted && p.ios?.status!==Notifications.IosAuthorizationStatus.PROVISIONAL)return;
  for(const {match,kind} of events){
    const score=match.homeScore!=null&&match.awayScore!=null?" "+match.homeScore+"–"+match.awayScore:"";
    await Notifications.scheduleNotificationAsync({content:{title:watchMatchTitle(match)+score,body:centerLabel(lang,kind)+(kind==="start"?" · "+watchMatchTime(match.kickoffUTC,lang)+" · "+match.channel:""),sound:"default",data:{matchId:match.id}},trigger:null});
  }
}

