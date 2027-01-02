import React from "react";
import {Pressable,ScrollView,StyleSheet,Text,View} from "react-native";
import {DS,Palette} from "../theme/designSystem";
import {Icon} from "./Icon";
import {LanguageCode,t} from "../i18n/translations";
import {CalendarMode,calendarDays,istanbulDay,shiftCalendar} from "../utils/fixtures";
import type {MatchItem} from "../types/match";

type Props={palette:Palette;lang:LanguageCode;mode:CalendarMode;anchor:string;day:string|null;now:number;matches:MatchItem[];onMode:(mode:CalendarMode)=>void;onAnchor:(date:string)=>void;onDay:(day:string|null)=>void};
export function FixtureCalendar({palette:p,lang,mode,anchor,day,now,matches,onMode,onAnchor,onDay}:Props){
  const s=StyleSheet.create({
    container:{gap:DS.spacing.xs}, row:{flexDirection:"row",alignItems:"center",gap:DS.spacing.xs},
    card:{backgroundColor:p.surface,borderWidth:1,borderColor:p.border,borderRadius:DS.radius.lg,padding:DS.spacing.xs,gap:DS.spacing.xs},
    tab:{flex:1,minHeight:DS.size.target,alignItems:"center",justifyContent:"center",borderRadius:DS.radius.md},
    selected:{backgroundColor:p.accentSoft}, body:{...DS.typography.body,color:p.textPrimary}, caption:{...DS.typography.caption,color:p.textSecondary}, accent:{color:p.accent},
    arrow:{minWidth:DS.size.target,minHeight:DS.size.target,alignItems:"center",justifyContent:"center"},
    date:{width:DS.size.target,minHeight:DS.size.target,alignItems:"center",justifyContent:"center",borderRadius:DS.radius.sm},
    week:{flexDirection:"row",gap:DS.spacing.xs}, marker:{width:8,height:8,borderRadius:4,backgroundColor:p.accent},
  });
  const tr=(k:string)=>t(lang,"calendar_"+k);
  const dates=calendarDays(anchor,mode),today=istanbulDay(now);
  const counts=new Map<string,number>();
  for(const m of matches){const k=istanbulDay(m.kickoffUTC);counts.set(k,(counts.get(k)??0)+1);}
  const fmt=(d:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat(lang,{...options,timeZone:"UTC"}).format(new Date(d+"T00:00:00Z"));
  const start=dates[0],end=dates[dates.length-1];
  const title=start?(mode==="month"?fmt(start,{month:"long",year:"numeric"}):fmt(start,{day:"numeric",month:"short"})+" – "+fmt(end,{day:"numeric",month:"short",year:"numeric"})):"";
  const offset=mode==="month"&&start?(new Date(start+"T00:00:00Z").getUTCDay()+6)%7:0;
  const cells:(string|null)[]=[...Array(offset).fill(null),...dates];
  const rows=Array.from({length:Math.ceil(cells.length/7)},(_,i)=>cells.slice(i*7,i*7+7));
  return <View style={s.container}>
    <View accessibilityRole="tablist" style={[s.card,s.row]}>{(["list","week","month"] as const).map(m=><Pressable key={m} accessibilityRole="tab" accessibilityState={{selected:mode===m}} onPress={()=>onMode(m)} style={[s.tab,mode===m&&s.selected]}><Text style={[s.body,mode===m&&s.accent]}>{tr(m)}</Text></Pressable>)}</View>
    {mode!=="list"&&<View style={s.card}>
      <View style={s.row}><Pressable accessibilityRole="button" accessibilityLabel={tr("previous")} onPress={()=>onAnchor(shiftCalendar(anchor,mode,-1))} style={s.arrow}><View style={{transform:[{rotate:"180deg"}]}}><Icon name="chevron" color={p.textPrimary}/></View></Pressable>
        <Text style={[s.body,{flex:1,textAlign:"center"}]}>{title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={tr("next")} onPress={()=>onAnchor(shiftCalendar(anchor,mode,1))} style={s.arrow}><Icon name="chevron" color={p.textPrimary}/></Pressable></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{gap:DS.spacing.xs}}>
          {mode==="month"&&<View style={s.week}>{Array.from({length:7},(_,i)=><View key={i} style={{width:DS.size.target,alignItems:"center"}}><Text style={s.caption}>{fmt("2027-01-"+String(4+i).padStart(2,"0"),{weekday:"short"})}</Text></View>)}</View>}
          {rows.map((row,i)=><View key={i} style={s.week}>{row.map((date,j)=>date?<Pressable key={date} accessibilityRole="button" accessibilityLabel={fmt(date,{dateStyle:"full"})+", "+(counts.get(date)??0)} accessibilityState={{selected:day===date}} onPress={()=>onDay(day===date?null:date)} style={[s.date,day===date&&s.selected]}>
            {mode==="week"&&<Text style={s.caption}>{fmt(date,{weekday:"short"})}</Text>}
            <Text style={[s.body,(date===today||day===date)&&s.accent]}>{Number(date.slice(-2))}</Text>
            {(counts.get(date)??0)>0?<View style={s.marker}/>:<View style={{height:8}}/>}
          </Pressable>:<View key={"blank"+j} style={s.date}/>)}</View>)}
        </View>
      </ScrollView>
      <View style={s.row}><Pressable accessibilityRole="button" onPress={()=>onAnchor(today)} style={s.tab}><Text style={s.accent}>{t(lang,"today")}</Text></Pressable><Pressable accessibilityRole="button" accessibilityState={{selected:!day}} onPress={()=>onDay(null)} style={[s.tab,!day&&s.selected]}><Text style={s.accent}>{tr("all")}</Text></Pressable></View>
    </View>}
  </View>
}
