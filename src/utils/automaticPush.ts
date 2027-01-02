import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { requestReminderPermission } from "./reminders";
import type { AlertKind } from "./teamProfile";
import type { LanguageCode } from "../i18n/translations";

const API="https://matchdial-push-kaplan.onrender.com";
const PROJECT_ID="d2183846-656e-484f-9007-df4d22682bea";
type Keychain={readPushSecret():Promise<string|null>;getOrCreatePushSecret():Promise<string>;clearPushSecret():Promise<void>};
const keys=Platform.OS==="ios"?requireOptionalNativeModule<Keychain>("MatchDialLiveActivity"):null;
export type PushPrefs={teams:string[];kinds:AlertKind[];lang:LanguageCode};
export type PushStatus="active"|"permission"|"registration"|"unavailable";
export function automaticPushAvailable(){return Platform.OS==="ios"&&typeof keys?.getOrCreatePushSecret==="function";}
function preferences(p:PushPrefs){return {teams:p.teams,kinds:p.kinds,lang:p.lang==="tr"?"tr":"en"};}
async function call(path:string,key:string,method:string,data?:unknown){
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),100000);
  try{
    return await fetch(API+path,{method,headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},...(data===undefined?{}:{body:JSON.stringify(data)}),signal:controller.signal});
  }finally{clearTimeout(timeout);}
}
async function token(devicePushToken?:Notifications.DevicePushToken){return (await Notifications.getExpoPushTokenAsync({projectId:PROJECT_ID,devicePushToken})).data;}
export function validEnrollmentProof(data:unknown):{challengeId:string;proof:string}|null{
  if(!data||typeof data!=="object")return null;
  const x=data as Record<string,unknown>;
  return x.kind==="push-enrollment"&&typeof x.challengeId==="string"&&/^[a-f0-9]{32}$/.test(x.challengeId)&&typeof x.proof==="string"&&/^[a-f0-9]{64}$/.test(x.proof)?{challengeId:x.challengeId,proof:x.proof}:null;
}
export async function enrollAutomaticPush(p:PushPrefs):Promise<PushStatus>{
  if(!automaticPushAvailable()||!keys)return "unavailable";
  let subscription:Notifications.EventSubscription|undefined;
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
    if(!(await requestReminderPermission()))return "permission";
    const key=await keys.getOrCreatePushSecret();
    const address=await token();
    // Install listener before sending: Expo may deliver before HTTP returns.
    let expected:string|null=null;
    const received=new Map<string,string>();
    let resolveProof:(v:string|null)=>void=()=>{};
    const proof=new Promise<string|null>(resolve=>{resolveProof=resolve;timer=setTimeout(()=>resolve(null),150000);});
    subscription=Notifications.addNotificationReceivedListener(n=>{
      const value=validEnrollmentProof(n.request.content.data);
      if(!value)return;
      if(expected===value.challengeId)resolveProof(value.proof);
      else if(received.size<8)received.set(value.challengeId,value.proof);
    });
    const response=await call("/v1/challenges",key,"POST",{token:address,...preferences(p)});
    if(!response.ok)return "unavailable";
    const result=await response.json();
    if(typeof result.challengeId!=="string"||!(/^[a-f0-9]{32}$/).test(result.challengeId))return "unavailable";
    expected=result.challengeId;
    const early=received.get(expected!);
    if(early)resolveProof(early);
    const value=await proof;
    if(!value)return "unavailable";
    const confirmed=await call("/v1/confirm",key,"POST",{challengeId:expected,proof:value});
    return confirmed.ok?"active":"unavailable";
  }catch{return "unavailable";}
  finally{subscription?.remove();if(timer)clearTimeout(timer);}
}
export async function syncAutomaticPush(p:PushPrefs,devicePushToken?:Notifications.DevicePushToken):Promise<PushStatus>{
  if(!keys)return "unavailable";
  try{
    const key=await keys.readPushSecret();
    if(!key)return "registration";
    const perm=await Notifications.getPermissionsAsync();
    if(!perm.granted&&perm.ios?.status!==Notifications.IosAuthorizationStatus.PROVISIONAL){
      // Stop server delivery on the next app launch after OS permission is revoked.
      const response=await call("/v1/installation",key,"DELETE");
      return response.ok?"permission":"unavailable";
    }
    const response=await call("/v1/installation",key,"PUT",{token:await token(devicePushToken),...preferences(p)});
    return response.ok?"active":response.status===409?"registration":"unavailable";
  }catch{return "unavailable";}
}
export async function disableAutomaticPush():Promise<boolean>{
  if(!keys)return false;
  try{
    const key=await keys.readPushSecret();
    if(!key)return true;
    const response=await call("/v1/installation",key,"DELETE");
    if(!response.ok)return false;
    // Keep the keychain entry to allow idempotent retries if local state persistence fails.
    return true;
  }catch{return false;}
}
