import React,{useEffect,useState} from "react";
import {Alert,Linking,Pressable,Text,View} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {DS,Palette} from "../theme/designSystem";
import type {LanguageCode} from "../i18n/translations";
import {wearLabel} from "../i18n/wearLabels";
import {WATCH_BRANDS,WatchBrand,sanitizeWatchBrand} from "../utils/watchNotifications";
import {scheduleWatchTest} from "../utils/reminders";
import {Icon} from "./Icon";
const KEY="matchdial_watch_brand_v1";
export function WatchSetup({palette,lang}:{palette:Palette;lang:LanguageCode}){
 const [brand,setBrand]=useState<WatchBrand>("other"),[busy,setBusy]=useState(false);
 const w=(key:Parameters<typeof wearLabel>[1])=>wearLabel(lang,key);
 const p=palette,{spacing:x,typography:t,radius:r}=DS;
 useEffect(()=>{let live=true;AsyncStorage.getItem(KEY).then(v=>{if(live)setBrand(sanitizeWatchBrand(v))}).catch(()=>{});return()=>{live=false}},[]);
 const change=(v:WatchBrand)=>{setBrand(v);void AsyncStorage.setItem(KEY,v).catch(()=>{})};
 const test=async()=>{if(busy)return;setBusy(true);try{const scheduled=await scheduleWatchTest(lang);Alert.alert(w("watch"),w(scheduled?"testScheduled":"permission"));}catch{Alert.alert(w("watch"),w("testError"))}finally{setBusy(false)}};
 return <View style={{gap:x.sm}}>
   <Text style={[t.caption,{color:p.textSecondary}]}>{w("watchHint")}</Text>
   <View style={{flexDirection:"row",flexWrap:"wrap",gap:x.xs}}>
   {WATCH_BRANDS.map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:brand===v}} onPress={()=>change(v)} style={{paddingHorizontal:x.sm,minHeight:DS.size.target,borderRadius:r.md,justifyContent:"center",borderWidth:1,borderColor:p.border,backgroundColor:brand===v?p.accentSoft:p.surface}}>
     <Text style={[t.caption,{color:brand===v?p.accent:p.textPrimary}]}>{w(v)}</Text>
   </Pressable>)}</View>
   <Text style={[t.body,{color:p.textPrimary}]}>{w((brand+"Guide") as "huaweiGuide"|"appleGuide"|"garminGuide"|"samsungGuide"|"otherGuide")}</Text>
   <Pressable accessibilityRole="button" accessibilityState={{disabled:busy}} disabled={busy} onPress={()=>void test()} style={{minHeight:DS.size.target,padding:x.sm,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:x.xs,backgroundColor:p.accent,borderRadius:r.md,opacity:busy?0.65:1}}>
     <Icon name="bell" color={p.onAccent}/><Text style={[t.body,{color:p.onAccent,flexShrink:1}]}>{w("test")}</Text>
   </Pressable>
   <Pressable accessibilityRole="button" onPress={()=>void Linking.openSettings().catch(()=>{})} style={{minHeight:DS.size.target,justifyContent:"center"}}><Text style={[t.body,{color:p.accent}]}>{w("settings")}</Text></Pressable>
 </View>
}
