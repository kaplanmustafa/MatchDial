import * as Notifications from "expo-notifications";
import type { ScoreEvent } from "./matchCenter";
import type { LanguageCode } from "../i18n/translations";
import { centerLabel } from "../i18n/centerLabels";
export async function showForegroundScoreAlerts(events: ScoreEvent[],lang:LanguageCode) {
  if(!events.length)return;
  const p=await Notifications.getPermissionsAsync();
  if(!p.granted && p.ios?.status!==Notifications.IosAuthorizationStatus.PROVISIONAL)return;
  for(const {match,kind} of events){
    const score=match.homeScore!=null&&match.awayScore!=null?" "+match.homeScore+"–"+match.awayScore:"";
    await Notifications.scheduleNotificationAsync({content:{title:centerLabel(lang,kind),body:match.homeTeam.name+" – "+match.awayTeam.name+score,sound:"default"},trigger:null});
  }
}
