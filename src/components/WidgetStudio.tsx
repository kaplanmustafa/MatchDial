import React,{useState} from "react";
import {Pressable,StyleSheet,Text,View} from "react-native";
import {DS, Palette} from "../theme/designSystem";
import type {MatchItem} from "../types/match";
import type {LanguageCode} from "../i18n/translations";
import {centerLabel} from "../i18n/centerLabels";
import {Icon} from "./Icon";

type Style="classic"|"minimal"|"countdown"|"fixtures";
type Size="small"|"medium"|"large";
const sizes:Record<Style,Size[]>={classic:["small","medium","large"],minimal:["small","medium"],countdown:["small","medium"],fixtures:["medium","large"]};
const colorFor=(id:string|null)=> id==="galatasaray"?["#FBB807","#500F1C"]:id==="fenerbahce"?["#FFD70D","#0C1F47"]:id==="besiktas"?["#EBEDF2","#14171C"]:id==="trabzonspor"?["#5CB8E6","#520D26"]:["#29C282","#121A24"];
export function WidgetStudio({palette,lang,matches,teamId,dark,now}:{palette:Palette;lang:LanguageCode;matches:MatchItem[];teamId:string|null;dark:boolean;now:number}) {
  const [style,setStyle]=useState<Style>("classic"),[size,setSize]=useState<Size>("medium"),[previewDark,setPreviewDark]=useState(dark);
  const label=(k:Parameters<typeof centerLabel>[1])=>centerLabel(lang,k);
  const {spacing:x,radius:r,typography:t}=DS;
  const preview=previewDark?DS.palettes.dark:DS.palettes.light;
  const filtered=matches.filter(m=>Date.parse(m.kickoffUTC)>now&&m.status!=="finished"&&(!teamId||[m.homeTeam.id,m.awayTeam.id].includes(teamId))).sort((a,b)=>Date.parse(a.kickoffUTC)-Date.parse(b.kickoffUTC));
  const m=filtered[0];const classic=style==="classic", [accentBg,darkBg]=colorFor(teamId??m?.homeTeam.id??null);
  const surface=classic?darkBg:preview.surface, ink=classic?"#FFFFFF":preview.textPrimary, muted=classic?"#D2D6DC":preview.textSecondary, accent=classic?accentBg:preview.accent;
  const time=(match:MatchItem)=>new Intl.DateTimeFormat(lang,{hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Europe/Istanbul"}).format(new Date(match.kickoffUTC));
  const date=(match:MatchItem)=>new Intl.DateTimeFormat(lang,{day:"numeric",month:"short",timeZone:"Europe/Istanbul"}).format(new Date(match.kickoffUTC));
  const countdown=m?Math.max(0,Math.ceil((Date.parse(m.kickoffUTC)-now)/60000)):0;
  const remaining=countdown>=1440?Math.floor(countdown/1440)+"d "+Math.floor(countdown%1440/60)+"h":Math.floor(countdown/60)+"h "+countdown%60+"m";
  const buttons=<T extends string,>(items:T[],selected:T,change:(v:T)=>void)=> <View style={styles.options}>{items.map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:selected===v}} onPress={()=>change(v)} style={[styles.option,{borderColor:palette.border,backgroundColor:selected===v?palette.accentSoft:palette.surface}]}><Text style={[t.caption,{color:selected===v?palette.accent:palette.textSecondary}]}>{label(v as Parameters<typeof centerLabel>[1])}</Text></Pressable>)}</View>;
  const text=(value:string,kind:"title"|"body"|"caption"="body",color=ink)=> <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[t[kind],{color}]}>{value}</Text>;
  return <View style={{gap:x.sm}}>
    {buttons(["classic","minimal","countdown","fixtures"] as Style[],style,v=>{setStyle(v);if(!sizes[v].includes(size))setSize(sizes[v][0])})}
    {buttons(sizes[style],size,setSize)}
    {buttons(["light","dark"] as const as ("light"|"dark")[],previewDark?"dark":"light",v=>setPreviewDark(v==="dark"))}
    <View style={{backgroundColor:preview.canvas,borderRadius:r.lg,padding:x.sm,alignItems:"center"}}>
      <View accessible accessibilityLabel={label("preview")+" "+label(style)} style={{width:size==="small"?"58%":"100%",minHeight:size==="large"?288:size==="small"?160:144,backgroundColor:surface,borderRadius:r.lg,padding:x.sm,gap:x.xs,borderWidth:1,borderColor:classic?darkBg:preview.border,overflow:"hidden"}}>
        <View style={{flexDirection:"row",alignItems:"center",gap:x.xs}}>
          <Icon name={style==="countdown"?"activity":style==="fixtures"?"calendar":"tv"} color={accent}/>
          {text(label(style==="fixtures"?"fixtures":style==="countdown"?"countdown":"next"),"caption",accent)}
        </View>
        {!m?text(label("none"),"body",muted):style==="fixtures"?
          filtered.slice(0,size==="large"?4:2).map(item=><View key={item.id} style={{flexDirection:"row",justifyContent:"space-between",gap:x.xs,borderTopWidth:1,borderTopColor:classic?"#FFFFFF26":preview.border,paddingTop:x.xs}}>
            <View style={{flex:1}}>{text(item.homeTeam.shortName+" – "+item.awayTeam.shortName)}{text(item.channel,"caption",muted)}</View>
            <View>{text(time(item))}{text(date(item),"caption",muted)}</View>
          </View>):style==="countdown"?<>{text(remaining,"title",accent)}{text(m.homeTeam.shortName+" – "+m.awayTeam.shortName)}{text(date(m)+" · "+time(m),"caption",muted)}</>:
          <>{<View style={{flexDirection:size==="small"?"column":"row",justifyContent:"space-between",gap:x.xs}}>
              <View style={{flex:size==="small"?0:1}}>{text(size==="small"?m.homeTeam.shortName+" – "+m.awayTeam.shortName:m.homeTeam.name)}{size!=="small"&&text(m.awayTeam.name)}</View>
              <View>{text(time(m),"title",accent)}{text(date(m),"caption",muted)}</View>
            </View>}{text(m.channel,"caption",muted)}
            {classic&&size==="large"&&filtered.slice(1,4).map(item=><View key={item.id} style={{flexDirection:"row",justifyContent:"space-between",gap:x.xs}}>{text(item.homeTeam.shortName+" – "+item.awayTeam.shortName)}{text(date(item),"caption",muted)}</View>)}</>}
      </View>
      <Text style={[t.caption,{color:preview.textSecondary,marginTop:x.xs}]}>{label("sample")}</Text>
    </View>
    <Text style={[t.caption,{color:palette.textSecondary}]}>{label("studioHint")}</Text>
  </View>
}
const styles=StyleSheet.create({options:{flexDirection:"row",flexWrap:"wrap",gap:DS.spacing.xs},option:{paddingHorizontal:DS.spacing.sm,minHeight:DS.size.target,justifyContent:"center",borderRadius:DS.radius.md,borderWidth:1}});
