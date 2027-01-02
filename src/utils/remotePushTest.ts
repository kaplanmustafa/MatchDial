// A diagnostic only: sends a single fixed message to this installation through Expo.
// No installation token is stored by MatchDial or sent to a MatchDial backend.
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { requestReminderPermission } from "./reminders";
import type { LanguageCode } from "../i18n/translations";
import { testPushPayload, testPushAccepted } from "./remotePushProtocol";

const PROJECT_ID = "d2183846-656e-484f-9007-df4d22682bea";
export type RemoteTestResult = "accepted" | "permission" | "failed";
export async function sendRemotePushTest(lang:LanguageCode):Promise<RemoteTestResult>{
  if(Platform.OS!=="ios")return "failed";
  try{
    if(!(await requestReminderPermission()))return "permission";
    const token=(await Notifications.getExpoPushTokenAsync({projectId:PROJECT_ID})).data;
    const message=testPushPayload(token,lang==="tr");
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch("https://exp.host/--/api/v2/push/send",{
        method:"POST",
        headers:{"Content-Type":"application/json","Accept":"application/json"},
        body:JSON.stringify(message),
        signal:controller.signal
      });
      if(!response.ok)return "failed";
      return testPushAccepted(await response.json())?"accepted":"failed";
    }finally{clearTimeout(timer);}
  }catch{return "failed";}
}
