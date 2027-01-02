import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { buildReminderPlan, ReminderOffset, REMINDER_PREFIX } from "./reminderPlan";
import type { MatchItem } from "../types/match";
import type { LanguageCode } from "../i18n/translations";
import { experienceLabel } from "../i18n/experienceLabels";
import { wearLabel } from "../i18n/wearLabels";
import { watchMatchTitle,watchReminderBody,WATCH_NOTICE_VERSION } from "./watchNotifications";

const CHANNEL = "match-reminders";
Notifications.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false})});

async function createChannel(){
  if(Platform.OS==="android")await Notifications.setNotificationChannelAsync(CHANNEL,{name:"Match reminders",importance:Notifications.AndroidImportance.DEFAULT});
}
async function allowed(){
  const p=await Notifications.getPermissionsAsync();
  return p.granted || p.ios?.status===Notifications.IosAuthorizationStatus.PROVISIONAL;
}
export async function requestReminderPermission(){
  await createChannel();
  if(await allowed())return true;
  await Notifications.requestPermissionsAsync();
  return allowed();
}

let pending:Promise<number>=Promise.resolve(0);
export function syncFavoriteReminders(matches:MatchItem[],favorites:string[],offsets:ReminderOffset[],lang:LanguageCode):Promise<number>{
  const run=async()=>{
    const existing=await Notifications.getAllScheduledNotificationsAsync();
    const owned=existing.filter(n=>n.identifier.startsWith(REMINDER_PREFIX));
    const permission=offsets.length>0 && await allowed();
    const plan=permission ? buildReminderPlan(matches,favorites,offsets,Date.now()) : [];
    if(permission)await createChannel();
    const wanted=new Map(plan.map(p=>[p.id,p]));
    const kept=new Set<string>();
    for(const n of owned){
      if(wanted.has(n.identifier)&&n.content.data?.language===lang&&n.content.data?.noticeVersion===WATCH_NOTICE_VERSION)kept.add(n.identifier);
      else await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
    for(const p of plan){
      if(kept.has(p.id))continue;
      const time=p.minutes===1440?"day":p.minutes===60?"hour":"minutes";
      await Notifications.scheduleNotificationAsync({identifier:p.id,content:{title:watchMatchTitle(p.match),body:watchReminderBody(p.match,lang,experienceLabel(lang,time)),sound:"default",data:{matchId:p.match.id,language:lang,noticeVersion:WATCH_NOTICE_VERSION}},trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(p.at),channelId:Platform.OS==="android"?CHANNEL:undefined}});
    }
    return plan.length;
  };
  pending=pending.catch(()=>0).then(run);
  return pending;
}

export async function scheduleWatchTest(lang:LanguageCode):Promise<boolean>{
  if(!(await requestReminderPermission()))return false;
  const id="matchdial-watch-test";
  await Notifications.cancelScheduledNotificationAsync(id).catch(()=>undefined);
  await Notifications.scheduleNotificationAsync({identifier:id,content:{title:wearLabel(lang,"testTitle"),body:wearLabel(lang,"testBody"),sound:"default",data:{kind:"watch-test"}},trigger:{type:Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,seconds:15,channelId:Platform.OS==="android"?CHANNEL:undefined}});
  return true;
}
