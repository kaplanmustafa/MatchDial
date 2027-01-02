import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  FlatList,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import * as Localization from "expo-localization";
import { StatusBar } from "expo-status-bar";
import { FixtureCalendar } from "./src/components/FixtureCalendar";
import { MatchCenterDetails } from "./src/components/MatchCenterDetails";
import { WidgetStudio } from "./src/components/WidgetStudio";
import { profileLabel } from "./src/i18n/profileLabels";
import { ALERT_KINDS, AlertKind, sanitizeAlertKinds, teamUpcoming, teamResults, headToHead, validFixturePayload, mergeInternationalFixtures } from "./src/utils/teamProfile";
import { centerLabel } from "./src/i18n/centerLabels";
import { hasScore, isLive, liveWindow, recentFinished, scoreEvents, teamStanding } from "./src/utils/matchCenter";
import { automaticPushAvailable, disableAutomaticPush, enrollAutomaticPush, syncAutomaticPush, PushStatus } from "./src/utils/automaticPush";
import { showForegroundScoreAlerts } from "./src/utils/scoreAlerts";
import { WatchSetup } from "./src/components/WatchSetup";
import { StandingsScreen } from "./src/components/StandingsScreen";
import { wearLabel } from "./src/i18n/wearLabels";
import { DEFAULT_HOME, HOME_LEAGUES, HOME_SCOPES, HomePreferences, sanitizeHomePreferences, shortcutRoute, activityMatchRoute } from "./src/utils/homePreferences";
import { DS, Palette, ThemeMode } from "./src/theme/designSystem";
import { Icon, IconName } from "./src/components/Icon";
import { GlassBackdrop, useReducedTransparency } from "./src/components/GlassBackdrop";
import { LANGUAGE_OPTIONS, LanguageCode, t } from "./src/i18n/translations";
import { MatchesPayload, MatchItem, TeamInfo, TeamRecentResult } from "./src/types/match";
import { designLabel } from "./src/i18n/designLabels";
import { syncWidgetData } from "./src/utils/widgetSync";
import { REMINDER_OFFSETS, ReminderOffset, sanitizeOffsets } from "./src/utils/reminderPlan";
import { requestReminderPermission, syncFavoriteReminders } from "./src/utils/reminders";
import { openMatchCalendar } from "./src/utils/matchCalendar";
import { activeLiveMatch, canStartLive, liveAvailable, liveRemoteStatus, startLiveMatch, stopLiveMatch, updateLiveMatch } from "./src/utils/liveActivity";
import { experienceLabel } from "./src/i18n/experienceLabels";
import { filterFixtures, istanbulDay, upcomingFixtures, CalendarMode, calendarFixtures } from "./src/utils/fixtures";
import { canonicalTeamId } from "./src/utils/teamColors";
import { carryTrackedIds, isDerbyMatch, isHighlightMatch, sanitizeTrackedIds } from "./src/utils/matchHighlights";
import { activeFilterCount, applyMatchFilters, followedLeaguesApply, MATCH_SCOPES, MatchFilters, MatchScope, NO_FILTERS, startView } from "./src/utils/matchFilters";
import { MatchFilterSheet } from "./src/components/MatchFilterSheet";
import { TeamMark } from "./src/components/TeamMark";
import { independenceNotice } from "./src/i18n/legalLabels";
import { filterLabel, FilterLabel } from "./src/i18n/filterLabels";

const REMOTE_URL = "https://matchdial-push-kaplan.onrender.com/v1/matches";
// Nothing is bundled: the first open needs the network, later ones start from the cache.
const NO_DATA: MatchesPayload = { updatedAt: "1970-01-01T00:00:00Z", season: "", matches: [] };
// The free server sleeps when unused and can take about a minute to wake.
const FETCH_TIMEOUT = 75000;
const KEY_FAVS = "matchdial_favs_v1";
const KEY_THEME = "matchdial_theme_v1";
const KEY_LANG = "matchdial_lang_v1";
const KEY_CACHE = "matchdial_cache_v2";
const KEY_WIDGET_TEAM = "matchdial_widget_team_v1";
const KEY_REMINDERS = "matchdial_reminders_v1";
const KEY_ALERT_KINDS = "matchdial_alert_kinds_v1";
const KEY_SCORE_ALERTS = "matchdial_score_alerts_v1";
const KEY_REMOTE_ALERTS = "matchdial_remote_alerts_v1";

const KEY_HOME_PREFS="matchdial_home_preferences_v1";
const KEY_TRACKED="matchdial_tracked_matches_v1";
type Tab = "matches" | "teams" | "standings" | "settings";

function normalizeTR(str: string): string {
  return str
    .toLowerCase()
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c");
}

const MONTHS_TR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const DAYS_TR = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <View style={{ flex: 1, backgroundColor: DS.palettes.dark.canvas, padding: DS.spacing.md, justifyContent: "center" }}>
          <Text style={{ ...DS.typography.title, color: DS.palettes.dark.textPrimary, marginBottom: DS.spacing.xs }}>
            MatchDial
          </Text>
          <Text style={{ ...DS.typography.body, color: DS.palettes.dark.textPrimary, marginBottom: DS.spacing.xs }}>
            Başlatma hatası algılandı:
          </Text>
          <Text style={{ ...DS.typography.caption, color: DS.palettes.dark.textSecondary }}>
            {this.state.error.name}: {this.state.error.message}
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

function detectDeviceLanguage(): LanguageCode {
  try {
    const tag = Localization.getLocales?.()[0]?.languageCode ?? "tr";
    if (tag === "pt") return "pt-BR";
    const match = LANGUAGE_OPTIONS.find((l) => l.code === tag);
    return match ? match.code : "tr";
  } catch {
    return "tr";
  }
}

function formatDateTR(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const tr = new Date(d.getTime() + 3 * 60 * 60 * 1000);
  const dd = tr.getUTCDate();
  const mon = MONTHS_TR[tr.getUTCMonth()] ?? "";
  const day = DAYS_TR[tr.getUTCDay()] ?? "";
  return `${dd} ${mon} ${day}`;
}

function formatTimeTR(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const tr = new Date(d.getTime() + 3 * 60 * 60 * 1000);
  return `${String(tr.getUTCHours()).padStart(2, "0")}:${String(tr.getUTCMinutes()).padStart(2, "0")}`;
}

function countdownLabel(iso: string, status?: string, clock?: string | null): string {
  if (status === "live") return clock ? `CANLI ${clock}` : "CANLI";
  const diffSec = Math.floor((new Date(iso).getTime() - Date.now()) / 1000);
  if (status === "finished") return "Maç bitti";
  if (diffSec <= 0) return "Başlama saati geçti";
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  if (days >= 1) return `${days} gün kaldı`;
  if (hours >= 1) return `${hours} saat kaldı`;
  return `${Math.max(1, Math.floor((diffSec % 3600) / 60))} dk kaldı`;
}

function shortChannel(ch: string): string {
  const low = ch.toLowerCase();
  if (low.includes("bein")) return "beIN Sports";
  if (low.includes("trt") && low.includes("tabii")) return "TRT/tabii";
  return ch;
}

function opponentMeta(
  match: MatchItem,
  teamId: string | null,
  lang: LanguageCode
): { title: string; subtitle: string; isHome: boolean | null } {
  const leagueName = t(lang, `league_${match.league}`);
  if (teamId) {
    const norm = normalizeTR(teamId);
    const homeMatch = normalizeTR(match.homeTeam.id) === norm || normalizeTR(match.homeTeam.name).includes(norm);
    const awayMatch = normalizeTR(match.awayTeam.id) === norm || normalizeTR(match.awayTeam.name).includes(norm);
    if (homeMatch) {
      return {
        title: match.awayTeam.name,
        subtitle: `${leagueName}, iç saha, ${shortChannel(match.channel)}`,
        isHome: true,
      };
    }
    if (awayMatch) {
      return {
        title: match.homeTeam.name,
        subtitle: `${leagueName}, deplasman, ${shortChannel(match.channel)}`,
        isHome: false,
      };
    }
  }
  return {
    title: `${match.homeTeam.name} – ${match.awayTeam.name}`,
    subtitle: `${leagueName}, ${shortChannel(match.channel)}`,
    isHome: null,
  };
}

function findRecentResults(
  payload: MatchesPayload,
  teamId: string | null
): TeamRecentResult[] {
  if (!teamId || !payload.recentResults) return [];
  const norm = normalizeTR(teamId);
  const direct = payload.recentResults[teamId] ?? payload.recentResults[norm];
  if (direct && direct.length > 0) return direct.slice(-5);
  for (const [k, v] of Object.entries(payload.recentResults)) {
    if (normalizeTR(k).includes(norm) || norm.includes(normalizeTR(k))) {
      if (v.length > 0) return v.slice(-5);
    }
  }
  return [];
}

function MatchDialApp() {
  const insets = useSafeAreaInsets();
  const systemScheme = useColorScheme();
  const [tab, setTab] = useState<Tab>("matches");
  const [scope, setScope] = useState<MatchScope>("upcoming");
  const [filters, setFilters] = useState<MatchFilters>(NO_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [trackedIds, setTrackedIds] = useState<string[]>([]);
  const [calendarMode,setCalendarMode]=useState<CalendarMode>("list");
  const [calendarAnchor,setCalendarAnchor]=useState(()=>istanbulDay(Date.now()));
  const [calendarDay,setCalendarDay]=useState<string|null>(null);
  const [search, setSearch] = useState("");
  const [payload, setPayload] = useState<MatchesPayload>(NO_DATA);
  const [favorites, setFavorites] = useState<string[]>(["galatasaray", "fenerbahce", "besiktas"]);
  const [widgetTeamId, setWidgetTeamId] = useState<string | null>(null);
  const [themeMode, setThemeMode] = useState<ThemeMode>("dark");
  const [lang, setLang] = useState<LanguageCode>(detectDeviceLanguage());
  const [refreshing, setRefreshing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [selectedSnapshot, setSelectedMatch] = useState<MatchItem | null>(null);
  const selectedMatch = selectedSnapshot ? payload.matches.find(m=>m.id===selectedSnapshot.id)??selectedSnapshot:null;
  const [scoreAlerts,setScoreAlerts]=useState(false);
  const [remoteAlerts,setRemoteAlerts]=useState(false);
  const [remoteBusy,setRemoteBusy]=useState(false);
  const [remoteStatus,setRemoteStatus]=useState<PushStatus|null>(null);
  const remoteLock=useRef(false);
  const remoteQueue=useRef<Promise<void>>(Promise.resolve());
  const remoteDesired=useRef(false);
  const pushPrefs=useRef({teams:favorites,kinds:[] as AlertKind[],lang});
  const [alertKinds,setAlertKinds]=useState<AlertKind[]>([...ALERT_KINDS]);
  pushPrefs.current={teams:favorites,kinds:alertKinds,lang};
  const [selectedTeam,setSelectedTeam]=useState<TeamInfo|null>(null);
  const [pendingMatchId,setPendingMatchId]=useState<string|null>(null);
  const [studioExpanded,setStudioExpanded]=useState(false);
  const [watchExpanded,setWatchExpanded]=useState(false);
  const [homeExpanded,setHomeExpanded]=useState(false);
  const [shortcutsExpanded,setShortcutsExpanded]=useState(false);
  const [homePrefs,setHomePrefs]=useState<HomePreferences>(DEFAULT_HOME);
  const [pendingRoute,setPendingRoute]=useState<"next"|"standings"|null>(null);
  const previousScoreFeed=useRef<MatchesPayload|null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [reminderOffsets,setReminderOffsets]=useState<ReminderOffset[]>([]);
  const [reminderCount,setReminderCount]=useState<number|null>(null);
  const [reminderBusy,setReminderBusy]=useState(false);
  const [liveId,setLiveId]=useState<string|null>(null);
  const [liveDelivery,setLiveDelivery]=useState("local");
  const [actionBusy,setActionBusy]=useState(false);

  const isDark = themeMode === "system" ? systemScheme === "dark" : themeMode === "dark";
  const reducedTransparency = useReducedTransparency();
  const [languageExpanded, setLanguageExpanded] = useState(false);
  const [formExpanded, setFormExpanded] = useState(false);
  const [meetingsExpanded,setMeetingsExpanded]=useState(false);

  const ui = isDark ? DS.palettes.dark : DS.palettes.light;
  const s = useMemo(() => makeStyles(ui), [ui]);
  const [teamSearch, setTeamSearch] = useState("");
  const [now, setNow] = useState(Date.now());
  const inFlight = useRef(false);
  const lastFetch = useRef(0);
  const etag=useRef<string|null>(null);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const d = (key: Parameters<typeof designLabel>[1]) => designLabel(lang, key);
  const e = (key: Parameters<typeof experienceLabel>[1]) => experienceLabel(lang,key);
  const cl = (key: Parameters<typeof centerLabel>[1]) => centerLabel(lang,key);
  const pl = (key:Parameters<typeof profileLabel>[1])=>profileLabel(lang,key);
  const wl = (key: Parameters<typeof wearLabel>[1]) => wearLabel(lang,key);
  const fl = (key: FilterLabel) => filterLabel(lang,key);
  const applyStart=(start:HomePreferences["start"],hasTeam:boolean)=>{const view=startView(start,hasTeam);setScope(view.scope);setFilters({...NO_FILTERS,teams:view.teams});};
  const closeCalendar=()=>{setCalendarMode("list");setCalendarDay(null)};
  const changeScope=(next:MatchScope)=>{setScope(next);if(next==="today"||next==="live")closeCalendar();};
  const toggleCalendar=()=>{if(calendarMode!=="list"){closeCalendar();return;}if(scope==="today"||scope==="live")setScope("upcoming");setCalendarMode("week");setCalendarAnchor(istanbulDay(now));setCalendarDay(null);};
  const changeHome=async(next:HomePreferences,changeStart=false)=>{setHomePrefs(next);if(changeStart){applyStart(next.start,!!widgetTeamId);closeCalendar();setSearch("");} try{await AsyncStorage.setItem(KEY_HOME_PREFS,JSON.stringify(next))}catch{}};
  useEffect(()=>{let active=true;const receive=(url:string|null)=>{if(active&&url){const route=shortcutRoute(url);if(route)setPendingRoute(route);else {const matchId=activityMatchRoute(url);if(matchId)setPendingMatchId(matchId)}}};Linking.getInitialURL().then(receive).catch(()=>{});const sub=Linking.addEventListener("url",event=>receive(event.url));return()=>{active=false;sub.remove()}},[]);
  const openMatch = (match: MatchItem) => { setSelectedTeam(null); setFormExpanded(false);setMeetingsExpanded(false); setSelectedMatch(match); };
  useEffect(()=>{
    let active=true;
    const handled=new Set<string>();
    const receive=(r:Notifications.NotificationResponse|null)=>{
      if(!active||!r||handled.has(r.notification.request.identifier))return;
      handled.add(r.notification.request.identifier);
      const id=r.notification.request.content.data?.matchId;
      if(typeof id==="string"&&id.length>0)setPendingMatchId(id);
      void Notifications.clearLastNotificationResponseAsync().catch(()=>{});
    };
    const sub=Notifications.addNotificationResponseReceivedListener(receive);
    void Notifications.getLastNotificationResponseAsync().then(receive).catch(()=>{});
    return()=>{active=false;sub.remove()};
  },[]);
  useEffect(()=>{
    if(!hydrated||!pendingMatchId)return;
    const match=payload.matches.find(m=>m.id===pendingMatchId);
    if(match){setSelectedTeam(null);setFormExpanded(false);setMeetingsExpanded(false);setSelectedMatch(match);setTab("matches");setPendingMatchId(null);}
    else if(!refreshing){setPendingMatchId(null);setTab("matches");}
  },[hydrated,pendingMatchId,payload,refreshing]);

  const loadRemote = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    lastFetch.current = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
    setRefreshing(true);
    setSyncError(false);
    try {
      const res = await fetch(REMOTE_URL, { headers: { Accept: "application/json", "Cache-Control": "no-cache", ...(etag.current?{"If-None-Match":etag.current}:{}) }, signal: controller.signal });
      if(res.status===304)return;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as MatchesPayload;
      if (validFixturePayload(json)) {
        etag.current=res.headers.get("ETag");
        setPayload(current => Date.parse(json.updatedAt) >= Date.parse(current.updatedAt) ? mergeInternationalFixtures(json) : current);
        const cache = await AsyncStorage.getItem(KEY_CACHE).catch(() => null);
        let cachedTime = 0;
        try {
          const cached = cache ? JSON.parse(cache) : null;
          cachedTime = Date.parse(cached?.updatedAt) || 0;
          if (validFixturePayload(cached)) {
            const before = mergeInternationalFixtures(cached).matches, after = mergeInternationalFixtures(json).matches;
            setTrackedIds(ids => {
              const next = carryTrackedIds(ids, before, after);
              if (next !== ids) void AsyncStorage.setItem(KEY_TRACKED, JSON.stringify(next)).catch(() => undefined);
              return next;
            });
          }
        } catch { /* invalid cache */ }
        if (Date.parse(json.updatedAt) >= cachedTime) {
          await AsyncStorage.setItem(KEY_CACHE, JSON.stringify(json)).catch(() => undefined);
        }
      } else { throw new Error("Invalid match data"); }
    } catch {
      setSyncError(true);
    } finally {
      clearTimeout(timeout);
      inFlight.current = false;
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [f, th, l, cache, wt, reminders, alerts, home, kinds, remote, tracked] = await Promise.all([
          AsyncStorage.getItem(KEY_FAVS),
          AsyncStorage.getItem(KEY_THEME),
          AsyncStorage.getItem(KEY_LANG),
          AsyncStorage.getItem(KEY_CACHE),
          AsyncStorage.getItem(KEY_WIDGET_TEAM),
          AsyncStorage.getItem(KEY_REMINDERS),
          AsyncStorage.getItem(KEY_SCORE_ALERTS),
          AsyncStorage.getItem(KEY_HOME_PREFS),
          AsyncStorage.getItem(KEY_ALERT_KINDS),
          AsyncStorage.getItem(KEY_REMOTE_ALERTS),
          AsyncStorage.getItem(KEY_TRACKED),
        ]);
        if(tracked){try{setTrackedIds(sanitizeTrackedIds(JSON.parse(tracked)))}catch{}}
        if (alerts==="true") setScoreAlerts(true);
        if(remote==="true"){remoteDesired.current=true;setRemoteAlerts(true);}
        if(kinds){try{setAlertKinds(sanitizeAlertKinds(JSON.parse(kinds)))}catch{}}
        if (reminders) { try { setReminderOffsets(sanitizeOffsets(JSON.parse(reminders))); } catch { /* invalid settings */ } }
        if (f) {
          const parsedFavs = JSON.parse(f);
          if (Array.isArray(parsedFavs)) setFavorites([...new Set(parsedFavs.filter((id): id is string => typeof id === "string").map(canonicalTeamId))]);
        }
        if (th === "system" || th === "light" || th === "dark") setThemeMode(th);
        if (l && LANGUAGE_OPTIONS.some((o) => o.code === l)) setLang(l as LanguageCode);
        if (wt && wt !== "all") { setWidgetTeamId(canonicalTeamId(wt)); applyStart("my_team",true); }
        if(home){try{const prefs=sanitizeHomePreferences(JSON.parse(home));setHomePrefs(prefs);applyStart(prefs.start,!!wt&&wt!=="all")}catch{}}
        if (cache) {
          const parsedCache = JSON.parse(cache);
          if (validFixturePayload(parsedCache)) setPayload(mergeInternationalFixtures(parsedCache));
        }
      } catch {
        // Start empty; the download below fills the screen
      } finally {
        setHydrated(true);
        loadRemote();
      }
    })();
  }, [loadRemote]);

  useEffect(() => {
    if (!hydrated) return;
    const refreshIfDue = () => {
      const interval=liveWindow(payload.matches,Date.now())?60000:5*60000;
      if (AppState.currentState === "active" && Date.now() - lastFetch.current >= interval) void loadRemote();
    };
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") { setNow(Date.now()); refreshIfDue(); }
      else previousScoreFeed.current=null;
    });
    const timer = setInterval(refreshIfDue, 60000);
    return () => { subscription.remove(); clearInterval(timer); };
  }, [hydrated, loadRemote, payload.matches]);

  useEffect(()=>{
    if(!hydrated||!scoreAlerts||remoteAlerts||AppState.currentState!=="active"){previousScoreFeed.current=null;return;}
    const previous=previousScoreFeed.current;previousScoreFeed.current=payload;
    if(previous&&previous!==payload&&Date.parse(payload.updatedAt)>Date.parse(previous.updatedAt)){
      void showForegroundScoreAlerts(scoreEvents(previous.matches,payload.matches,favorites,Date.now()).filter(event=>alertKinds.includes(event.kind)),lang).catch(()=>{});
    }
  },[hydrated,scoreAlerts,remoteAlerts,payload,favorites,lang,alertKinds]);
  // Serialize changes so a queued preference update cannot undo opt-out.
  const queueRemoteSync=useCallback((devicePushToken?:Notifications.DevicePushToken)=>{
    remoteQueue.current=remoteQueue.current.catch(()=>{}).then(async()=>{
      if(!remoteDesired.current||remoteLock.current)return;
      const result=await syncAutomaticPush(pushPrefs.current,devicePushToken);
      if(remoteDesired.current)setRemoteStatus(result);
    });
  },[]);
  useEffect(()=>{
    if(!hydrated||!remoteAlerts)return;
    queueRemoteSync();
    const sub=AppState.addEventListener("change",state=>{if(state==="active")queueRemoteSync()});
    const tokenSub=Notifications.addPushTokenListener(devicePushToken=>queueRemoteSync(devicePushToken));
    return()=>{sub.remove();tokenSub.remove()};
  },[hydrated,remoteAlerts,favorites,alertKinds,lang,queueRemoteSync]);
  const changeRemoteAlerts=async(enable:boolean)=>{
    if(remoteLock.current)return;
    remoteLock.current=true;setRemoteBusy(true);
    try{
      await remoteQueue.current.catch(()=>{});
      if(enable){
        // Persist explicit opt-in before registering so an ambiguous network result
        // still leaves an accessible opt-out, never a hidden server subscription.
        await AsyncStorage.setItem(KEY_REMOTE_ALERTS,"true");
        remoteDesired.current=true;setRemoteAlerts(true);
        const result=await enrollAutomaticPush(pushPrefs.current);
        setRemoteStatus(result);
      }else{
        if(await disableAutomaticPush()){
          remoteDesired.current=false;setRemoteAlerts(false);setRemoteStatus(null);
          await AsyncStorage.setItem(KEY_REMOTE_ALERTS,"false");
        }else setRemoteStatus("unavailable");
      }
    }catch{setRemoteStatus("unavailable")}
    finally{remoteLock.current=false;setRemoteBusy(false);if(remoteDesired.current)queueRemoteSync();}
  };
  const toggleScoreAlerts=async()=>{
    try{
      if(!scoreAlerts&&!(await requestReminderPermission())){Alert.alert(cl("alerts"),e("permission"));return;}
      await AsyncStorage.setItem(KEY_SCORE_ALERTS,String(!scoreAlerts));setScoreAlerts(!scoreAlerts);
    }catch{Alert.alert(cl("alerts"),e("error"));}
  };

  const toggleAlertKind=async(kind:AlertKind)=>{
    const next=alertKinds.includes(kind)?alertKinds.filter(k=>k!==kind):sanitizeAlertKinds([...alertKinds,kind]);
    setAlertKinds(next);
    try{await AsyncStorage.setItem(KEY_ALERT_KINDS,JSON.stringify(next))}catch{Alert.alert(cl("alerts"),e("error"))}
  };
  useEffect(()=>{
    if(!hydrated)return;
    let alive=true;
    syncFavoriteReminders(payload.matches,favorites,reminderOffsets,lang).then(count=>{if(alive)setReminderCount(count)}).catch(()=>{if(alive)setReminderCount(null)});
    return ()=>{alive=false};
  },[hydrated,payload,favorites,reminderOffsets,lang]);
  useEffect(()=>{
    if(!hydrated)return;
    const id=activeLiveMatch();
    setLiveId(id);
    const current=payload.matches.find(m=>m.id===id);
    if(current)void updateLiveMatch(current,payload.updatedAt,lang,remoteAlerts).then(async()=>{setLiveId(activeLiveMatch());setLiveDelivery(await liveRemoteStatus())}).catch(()=>{});
    else setLiveDelivery("local");
  },[hydrated,payload,lang,now,remoteAlerts]);
  const toggleReminder=async(offset:ReminderOffset)=>{
    if(reminderBusy)return;
    setReminderBusy(true);
    try{
      const next=reminderOffsets.includes(offset)?reminderOffsets.filter(v=>v!==offset):sanitizeOffsets([...reminderOffsets,offset]);
      if(next.length>0&&!reminderOffsets.includes(offset)&&!(await requestReminderPermission())){
        Alert.alert(e("reminders"),e("permission"));
        return;
      }
      await AsyncStorage.setItem(KEY_REMINDERS,JSON.stringify(next));
      setReminderOffsets(next);
    }catch{Alert.alert(e("reminders"),e("error"))}finally{setReminderBusy(false)}
  };
  const calendarAction=async(match:MatchItem)=>{
    if(actionBusy)return;
    setActionBusy(true);
    try{await openMatchCalendar(match)}catch{Alert.alert(e("calendar"),e("error"))}finally{setActionBusy(false)}
  };
  const liveAction=async(match:MatchItem)=>{
    if(actionBusy)return;
    setActionBusy(true);
    try{
      if(activeLiveMatch()===match.id){await stopLiveMatch(match.id)}
      else {const latest=payload.matches.find(m=>m.id===match.id)??match;await startLiveMatch(latest,payload.updatedAt,lang,remoteAlerts&&remoteStatus==="active")}
      setLiveId(activeLiveMatch());setLiveDelivery(await liveRemoteStatus());
    }catch{Alert.alert(e("live"),e("error"))}finally{setActionBusy(false)}
  };

  const selectedWidgetTeamName = useMemo(() => {
    if (!widgetTeamId) return null;
    for (const m of payload.matches) {
      if (m.homeTeam.id === widgetTeamId) return m.homeTeam.name;
      if (m.awayTeam.id === widgetTeamId) return m.awayTeam.name;
    }
    return widgetTeamId;
  }, [widgetTeamId, payload]);

  useEffect(() => {
    if (!hydrated) return;
    syncWidgetData(payload, favorites, lang, widgetTeamId, selectedWidgetTeamName);
  }, [hydrated, payload, favorites, lang, widgetTeamId, selectedWidgetTeamName]);

  const toggleFavorite = async (id: string) => {
    const next = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id];
    setFavorites(next);
    await AsyncStorage.setItem(KEY_FAVS, JSON.stringify(next));
  };

  const toggleTracked = async (id: string) => {
    const next = trackedIds.includes(id) ? trackedIds.filter((x) => x !== id) : [...trackedIds, id];
    setTrackedIds(next);
    await AsyncStorage.setItem(KEY_TRACKED, JSON.stringify(next)).catch(() => undefined);
  };

  const selectWidgetTeam = async (id: string | null) => {
    setWidgetTeamId(id);
    applyStart(id ? "my_team" : "all", !!id);
    setSearch("");
    await AsyncStorage.setItem(KEY_WIDGET_TEAM, id ?? "all");
  };

  const changeTheme = async (mode: ThemeMode) => {
    setThemeMode(mode);
    await AsyncStorage.setItem(KEY_THEME, mode);
  };

  const changeLang = async (code: LanguageCode) => {
    setLang(code);
    await AsyncStorage.setItem(KEY_LANG, code);
  };

  const allTeams = useMemo<TeamInfo[]>(() => {
    const map = new Map<string, TeamInfo>();
    for (const m of payload.matches) {
      map.set(m.homeTeam.id, m.homeTeam);
      map.set(m.awayTeam.id, m.awayTeam);
    }
    for(const row of Object.values(payload.standings??{})){
      if(row.teamId&&row.name&&!map.has(row.teamId))map.set(row.teamId,{id:row.teamId,name:row.name,shortName:row.name.slice(0,3).toUpperCase(),country:"TR"});
    }
    return [...map.values()].sort((a, b) => {
      if (a.country === "TR" && b.country !== "TR") return -1;
      if (a.country !== "TR" && b.country === "TR") return 1;
      return a.name.localeCompare(b.name);
    });
  }, [payload]);

  const sortedUpcoming = useMemo(() => upcomingFixtures(payload.matches, now), [payload, now]);

  const filterContext = useMemo(()=>({prefs:homePrefs,teamId:widgetTeamId,favorites,trackedIds}),[homePrefs,widgetTeamId,favorites,trackedIds]);
  const homePool = useMemo(()=>applyMatchFilters(sortedUpcoming,filters,filterContext),[sortedUpcoming,filters,filterContext]);
  const heroMatch = useMemo(() => {
    if (widgetTeamId) {
      const wt = homePool.find(
        (m) => m.homeTeam.id === widgetTeamId || m.awayTeam.id === widgetTeamId
      );
      if(wt||filters.teams==="my_team")return wt;
    }
    return (
      homePool.find((m) => favorites.includes(m.homeTeam.id) || favorites.includes(m.awayTeam.id)) ??
      homePool[0]
    );
  }, [homePool, widgetTeamId, favorites, filters.teams]);
  useEffect(()=>{if(!hydrated||!pendingRoute)return;setPendingRoute(null);setSelectedTeam(null);setSearch("");setFormExpanded(false);setMeetingsExpanded(false);if(pendingRoute==="standings"){setSelectedMatch(null);setTab("standings");return;}setTab("matches");setCalendarMode("list");setCalendarDay(null);applyStart(widgetTeamId?"my_team":"all",!!widgetTeamId);const next=sortedUpcoming.find(m=>Date.parse(m.kickoffUTC)>now&&widgetTeamId&&[m.homeTeam.id,m.awayTeam.id].includes(widgetTeamId))??sortedUpcoming.find(m=>Date.parse(m.kickoffUTC)>now&&[m.homeTeam.id,m.awayTeam.id].some(id=>favorites.includes(id)))??sortedUpcoming.find(m=>Date.parse(m.kickoffUTC)>now);if(next)setSelectedMatch(next);},[hydrated,pendingRoute,sortedUpcoming,widgetTeamId,favorites,now]);

  const confirmedLive = useMemo(()=>payload.matches.filter(m=>isLive(m,now)),[payload,now]);
  const finishedMatches = useMemo(()=>recentFinished(payload.matches,now),[payload,now]);

  const filterCount = activeFilterCount(filters);
  const showHero = scope==="upcoming" && calendarMode==="list" && homePrefs.featured && !search.trim() && filterCount===(filters.teams==="my_team"?1:0) && !!heroMatch;
  const scopeMatches = useMemo(() => filterFixtures(scope==="live"?applyMatchFilters(confirmedLive,filters,filterContext):scope==="results"?applyMatchFilters(finishedMatches,filters,filterContext):homePool, {
    filter: scope==="today"?"today":"all", selectedTeamId: widgetTeamId, favorites, query: search, now,
    featuredId: showHero ? heroMatch?.id : undefined,
    leagueName: league => t(lang, "league_" + league),
  }), [homePool, confirmedLive, finishedMatches, scope, filters, filterContext, widgetTeamId, favorites, search, now, showHero, heroMatch, lang]);
  const displayMatches=useMemo(()=>calendarFixtures(scopeMatches,calendarMode,calendarAnchor,calendarDay),[scopeMatches,calendarMode,calendarAnchor,calendarDay]);
  const filterLeagues=useMemo(()=>{const present=new Set(payload.matches.map(m=>m.league));return HOME_LEAGUES.filter(l=>present.has(l)||filters.leagues.includes(l))},[payload,filters.leagues]);
  const scopeLabel=(id:MatchScope)=>id==="today"?t(lang,"today"):id==="live"?fl("live")+(confirmedLive.length?" ("+confirmedLive.length+")":""):fl(id);
  const filterSummary=[
    filters.teams==="my_team"?selectedWidgetTeamName:filters.teams==="favorites"?t(lang,"filter_favorites"):null,
    ...filters.leagues.map(l=>t(lang,"league_"+l)),
    filters.channel==="all"?null:{atv:"ATV / A Spor",trt:"TRT / tabii",bein:"beIN Sports"}[filters.channel],
    filters.free?t(lang,"free_to_air"):null,
    filters.highlights?fl("highlights"):null,
    filters.tracked?fl("tracked"):null,
  ].filter(Boolean).join(" · ");

  const date = (iso: string) => {
    const value = new Date(iso);
    if (Number.isNaN(value.getTime())) return iso;
    try { return new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", weekday: "short", timeZone: "Europe/Istanbul" }).format(value); }
    catch { return formatDateTR(iso); }
  };
  const dayHeading = (iso: string) => {
    const day = istanbulDay(iso);
    if (day === istanbulDay(now)) return t(lang, "today") + " · " + date(iso);
    if (day === istanbulDay(now + 86400000)) return t(lang, "tomorrow") + " · " + date(iso);
    return date(iso);
  };
  const shareMatch = async (m: MatchItem) => {
    const homeSt = teamStanding(payload, m.homeTeam.id);
    const awaySt = teamStanding(payload, m.awayTeam.id);
    const standingLine = homeSt || awaySt
      ? [
          homeSt ? `${m.homeTeam.shortName}: #${homeSt.rank} (${homeSt.points}P)` : null,
          awaySt ? `${m.awayTeam.shortName}: #${awaySt.rank} (${awaySt.points}P)` : null,
        ].filter(Boolean).join(" · ")
      : null;
    const fmtForm = (teamId: string) => {
      const res = teamResults(payload, teamId, Math.min(now, Date.parse(m.kickoffUTC) - 1)).slice(0, 5);
      if (!res.length) return null;
      return res.map(r => (lang === "tr" ? (r.result === "W" ? "G" : r.result === "D" ? "B" : "M") : r.result)).join("-");
    };
    const hForm = fmtForm(m.homeTeam.id);
    const aForm = fmtForm(m.awayTeam.id);
    const formLine = hForm || aForm
      ? `${lang === "tr" ? "Son 5" : "Last 5"}: ` + [hForm ? `${m.homeTeam.shortName} ${hForm}` : null, aForm ? `${m.awayTeam.shortName} ${aForm}` : null].filter(Boolean).join(" · ")
      : null;
    const tag = isDerbyMatch(m) ? (lang === "tr" ? " · DERBİ" : " · DERBY") : "";
    const message = [
      `⚽ ${m.homeTeam.name} – ${m.awayTeam.name}${tag}`,
      `${t(lang, "league_" + m.league)} · ${countdown(m)}`,
      `${date(m.kickoffUTC)} · ${formatTimeTR(m.kickoffUTC)} (TR / UTC+3)`,
      `${t(lang, "channel")}: ${m.channel}${m.isFreeToAir ? " · " + t(lang, "free_to_air") : ""}`,
      standingLine,
      formLine,
      m.stadium ? `${t(lang, "stadium")}: ${m.stadium}` : null,
      "MatchDial",
    ].filter(Boolean).join("\n");
    try { await Share.share({ message }); } catch { Alert.alert("MatchDial", d("shareError")); }
  };
  const score = (m: MatchItem) => hasScore(m,now);
  const countdown = (m: MatchItem) => {
    if (m.status === "live" || m.status === "finished") return statusText(m);
    const minutes = Math.ceil((new Date(m.kickoffUTC).getTime() - now) / 60000);
    if (!Number.isFinite(minutes) || minutes <= 0) return statusText(m);
    try {
      const formatter = new Intl.RelativeTimeFormat(lang, {numeric:"always",style:"short"});
      if (minutes >= 1440) return formatter.format(Math.floor(minutes/1440),"day");
      if (minutes >= 60) return formatter.format(Math.floor(minutes/60),"hour");
      return formatter.format(minutes,"minute");
    } catch { return lang === "tr" ? countdownLabel(m.kickoffUTC,m.status,m.displayClock) : date(m.kickoffUTC); }
  };
  const statusText = (m: MatchItem) => {
    if (m.status === "live") return isLive(m,now)?[t(lang, "live"), m.displayClock].filter(Boolean).join(" · "):cl("stale");
    if (m.status === "finished") return t(lang, "finished");
    if (new Date(m.kickoffUTC).getTime() <= now) return d("scheduled");
    return date(m.kickoffUTC);
  };

  const glass = (radius: number, strong=false, liquid=false) => <GlassBackdrop palette={ui} dark={isDark} reduced={reducedTransparency} radius={radius} strong={strong} liquid={liquid}/>;
  const icon = (name: IconName, color = ui.textSecondary) => <Icon name={name} color={color}/>;
  const iconButton = (name: IconName, label: string, action: () => void, disabled = false) =>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={action} style={s.iconButton}>
      {glass(DS.radius.lg)}{icon(name, disabled ? ui.textSecondary : ui.textPrimary)}
    </Pressable>;

  const searchVisible = searchOpen||search!=="";
  const toolButton = (name: IconName, label: string, active: boolean, action: () => void, count = 0) =>
    <Pressable accessibilityRole="button" accessibilityLabel={count?label+", "+count:label} accessibilityState={{selected:active}} onPress={action} style={({pressed})=>[s.iconButton,pressed&&s.pressed]}>
      {glass(DS.radius.lg)}{active&&<View pointerEvents="none" style={[StyleSheet.absoluteFill,s.activeControl,s.toolActive]}/>}{icon(name, active ? ui.accent : ui.textPrimary)}
      {count>0&&<View pointerEvents="none" style={s.badge}><Text allowFontScaling={false} style={s.badgeText}>{count}</Text></View>}
    </Pressable>;

  const teamMark = (team: TeamInfo, large = false) => <TeamMark team={team} palette={ui} large={large}/>;

  const searchField = (value: string, change: (v:string)=>void, placeholder:string, autoFocus=false) =>
    <View style={s.search}>
      {glass(DS.radius.lg)}{icon("search",ui.glassText)}
      <TextInput accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor={ui.glassText} value={value} onChangeText={change} style={s.input} autoCorrect={false} autoFocus={autoFocus}/>
      {value!=="" && <Pressable accessibilityRole="button" accessibilityLabel={t(lang,"close")} onPress={()=>change("")} style={s.clearButton}>{icon("close")}</Pressable>}
    </View>;

  const matchBoard = (m: MatchItem) =>
    <View style={s.board}>
      <View style={s.boardTeam}>{teamMark(m.homeTeam,true)}<Text style={s.teamName} numberOfLines={3}>{m.homeTeam.name}</Text></View>
      <View style={s.boardCenter}>
        <Text style={s.boardTime} adjustsFontSizeToFit numberOfLines={1}>{score(m) ? [m.homeScore,m.awayScore].join(" – ") : formatTimeTR(m.kickoffUTC)}</Text>
        <Text style={s.centerCaption} numberOfLines={2}>{statusText(m)}</Text>
      </View>
      <View style={s.boardTeam}>{teamMark(m.awayTeam,true)}<Text style={s.teamName} numberOfLines={3}>{m.awayTeam.name}</Text></View>
    </View>;

  const primary = (label: string, onPress:()=>void, name?:IconName, disabled=false) =>
    <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[s.primary,pressed&&s.pressed,disabled&&s.disabled]}>
      {name && icon(name,ui.onAccent)}<Text style={s.primaryText}>{label}</Text>
    </Pressable>;

  const matchCard = (m:MatchItem) => {
    const channel=m.channel==="Yayın bekleniyor"?t(lang,"channel_unconfirmed"):m.channel;
    return <Pressable accessibilityRole="button" accessibilityLabel={[d("next"),m.homeTeam.name+" – "+m.awayTeam.name,score(m)?m.homeScore+" – "+m.awayScore:date(m.kickoffUTC)+" "+formatTimeTR(m.kickoffUTC),countdown(m),channel].join(", ")} accessibilityHint={t(lang,"match_detail")} onPress={()=>openMatch(m)} style={({pressed})=>[s.card,s.hero,pressed&&s.pressed]}>
      <View style={s.between}><Text style={[s.caption,s.flex]} numberOfLines={1}>{d("next")} · {t(lang,"league_"+m.league)}</Text><Text style={[s.caption,s.accent]}>{countdown(m)}</Text></View>
      {matchBoard(m)}
      <View style={[s.inline,s.heroChannel]}>{icon("tv")}<Text style={s.caption} numberOfLines={1}>{channel}{m.isFreeToAir?" · "+t(lang,"free_to_air"):""}</Text></View>
    </Pressable>;
  };

  const section = (title:string,trailing?:React.ReactNode) => <View style={s.between}><Text style={s.headline}>{title}</Text>{trailing}</View>;
  const teamList = allTeams.filter(team=>normalizeTR(team.name+" "+team.shortName).includes(normalizeTR(teamSearch.trim()))).sort((a,b)=>Number(b.id===widgetTeamId)-Number(a.id===widgetTeamId)||Number(favorites.includes(b.id))-Number(favorites.includes(a.id)));
  const currentLanguage = LANGUAGE_OPTIONS.find(opt=>opt.code===lang)?.label??lang;
  const header = <View style={s.header}>
    <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[s.title,s.flex]}>{tab==="standings"?wl("standings"):t(lang,"tab_"+tab)}</Text>
    {tab==="matches"&&<View style={s.inline}>
      {toolButton("search",fl("search"),searchVisible,()=>{if(searchVisible){setSearch("");setSearchOpen(false)}else setSearchOpen(true)})}
      {toolButton("calendar",fl("calendar"),calendarMode!=="list",toggleCalendar)}
      {toolButton("filter",fl("filter"),filterCount>0,()=>setFilterOpen(true),filterCount)}
    </View>}
  </View>;

  const matchHeader = <View style={s.matchHeader}>
    <View accessibilityRole="tablist" style={s.segment}>
      {glass(DS.radius.lg)}
      {MATCH_SCOPES.map(id=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:scope===id}} onPress={()=>changeScope(id)} style={[s.segmentItem,s.scopeItem,scope===id&&s.activeControl]}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[s.scopeText,scope===id&&s.accent]}>{scopeLabel(id)}</Text>
      </Pressable>)}
    </View>
    {searchVisible&&searchField(search,setSearch,t(lang,"search_matches"),true)}
    {filterCount>0&&<View style={s.between}>
      <Pressable accessibilityRole="button" accessibilityLabel={fl("filter")+": "+filterSummary} onPress={()=>setFilterOpen(true)} style={[s.textButton,s.flex,s.summary]}><Text numberOfLines={1} style={s.body}>{filterSummary}</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={()=>setFilters(NO_FILTERS)} style={s.textButton}><Text style={[s.body,s.accent]}>{fl("clear")}</Text></Pressable>
    </View>}
    {calendarMode!=="list"&&<FixtureCalendar palette={ui} lang={lang} mode={calendarMode} anchor={calendarAnchor} day={calendarDay} now={now} matches={scopeMatches} onMode={mode=>{setCalendarMode(mode);setCalendarAnchor(istanbulDay(now));setCalendarDay(null)}} onAnchor={anchor=>{setCalendarAnchor(anchor);setCalendarDay(null)}} onDay={setCalendarDay}/>}
    {syncError&&<View style={s.between}><Text accessibilityRole="alert" style={[s.caption,s.flex]}>{t(lang,"sync_error")}</Text><Pressable accessibilityRole="button" disabled={refreshing} onPress={()=>{void loadRemote()}} style={s.textButton}><Text style={[s.body,s.accent]}>{t(lang,"refresh_now")}</Text></Pressable></View>}
    {showHero&&heroMatch&&matchCard(heroMatch)}
    {section(scope==="live"?cl("live"):scope==="results"?cl("results"):d("fixture"),<Text style={s.caption}>{followedLeaguesApply(filters,homePrefs)?wl("selectedLeagues")+" · ":""}{displayMatches.length}</Text>)}
    {scope==="live"&&<Text style={s.caption}>{cl("alertsHint")}</Text>}
  </View>;

  const rowMatch = ({item:m,index}:{item:MatchItem;index:number}) => {
    const showDate=index===0||istanbulDay(displayMatches[index-1].kickoffUTC)!==istanbulDay(m.kickoffUTC);
    return <View>
      {showDate&&<Text style={s.dateHeading}>{dayHeading(m.kickoffUTC)}</Text>}
      <Pressable accessibilityRole="button" accessibilityLabel={m.homeTeam.name+" – "+m.awayTeam.name+" "+formatTimeTR(m.kickoffUTC)} onPress={()=>openMatch(m)} style={({pressed})=>[s.card,s.matchRow,isHighlightMatch(m)&&s.highlightRow,pressed&&s.pressed]}>
        <View style={s.matchTeams}>
          <View style={s.inline}>{teamMark(m.homeTeam)}<Text style={[s.body,s.flex]} numberOfLines={2}>{m.homeTeam.name}</Text>{score(m)&&<Text numberOfLines={1} style={[s.body,s.scoreText]}>{m.homeScore}</Text>}</View>
          <View style={s.inline}>{teamMark(m.awayTeam)}<Text style={[s.body,s.flex]} numberOfLines={2}>{m.awayTeam.name}</Text>{score(m)&&<Text numberOfLines={1} style={[s.body,s.scoreText]}>{m.awayScore}</Text>}</View>
          <View style={s.inline}><Text style={[s.caption,s.flex]} numberOfLines={1}>{t(lang,"league_"+m.league)}</Text>{isDerbyMatch(m)&&<Text numberOfLines={1} style={[s.caption,s.accent,{fontWeight:"600"}]}>{lang==="tr"?"Derbi":"Derby"}</Text>}{!isDerbyMatch(m)&&m.league==="super_cup"&&<Text numberOfLines={1} style={[s.caption,s.accent,{fontWeight:"600"}]}>{lang==="tr"?"Kupa":"Cup"}</Text>}{trackedIds.includes(m.id)&&<Text numberOfLines={1} style={[s.caption,s.accent]}>★</Text>}</View>
        </View>
        <View style={s.matchRight}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={s.rowTime}>{formatTimeTR(m.kickoffUTC)}</Text>
          <Text style={s.rightCaption} numberOfLines={2}>{m.channel==="Yayın bekleniyor"?t(lang,"channel_unconfirmed"):shortChannel(m.channel)}</Text>
          {m.isFreeToAir&&<Text style={s.rightCaption}>{t(lang,"free_to_air")}</Text>}
          {isLive(m,now)&&<Text style={[s.rightCaption,s.accent]}>{statusText(m)}</Text>}
          {m.status==="finished"&&<Text style={s.rightCaption}>{t(lang,"finished")}</Text>}
        </View>
      </Pressable>
    </View>;
  };
  const settingRow = (label:string,value:string) => <View style={s.settingRow}><Text style={[s.caption,s.flex]}>{label}</Text><Text style={s.settingValue}>{value}</Text></View>;

  const teamsHeader = <View style={s.screenStack}>
    <View style={[s.card,s.cardPadding]}>
      <Text style={s.headline}>{d("widgetTeam")}</Text>
      <Text style={s.caption}>{d("widgetHint")}</Text>
      <View style={s.between}><Text style={[s.body,s.flex]}>{selectedWidgetTeamName??d("allTeams")}</Text>
        {widgetTeamId&&<Pressable accessibilityRole="button" accessibilityLabel={t(lang,"filter_all")} onPress={()=>selectWidgetTeam(null)} style={s.textButton}><Text style={[s.body,s.accent]}>{t(lang,"filter_all")}</Text></Pressable>}
      </View>
    </View>
    <Text style={s.caption}>{pl("profileHint")}</Text>
    {searchField(teamSearch,setTeamSearch,t(lang,"search_teams"))}
    {section(d("allTeams"),<Text style={s.caption}>{favorites.length} {t(lang,"filter_favorites")}</Text>)}
  </View>;

  return <SafeAreaView edges={["top","left","right","bottom"]} style={s.safe}>
      <StatusBar style={isDark?"light":"dark"}/>
      {header}
      {tab==="matches"&&<FlatList data={displayMatches} keyExtractor={m=>m.id} renderItem={rowMatch} ListHeaderComponent={matchHeader} ListEmptyComponent={showHero ? null : <View style={s.empty}><Text style={s.caption}>{payload===NO_DATA&&refreshing?d("refreshing"):scope==="live"?cl("noLive"):scope==="results"?cl("noResults"):t(lang,"empty_matches")}</Text>{filterCount>0?null:(search.trim()||calendarMode!=="list")?<Pressable accessibilityRole="button" onPress={()=>{setSearch("");setSearchOpen(false);closeCalendar()}} style={s.textButton}><Text style={[s.body,s.accent]}>{fl("clear")}</Text></Pressable>:scope!=="upcoming"&&<Pressable accessibilityRole="button" onPress={()=>setScope("upcoming")} style={s.textButton}><Text style={[s.body,s.accent]}>{fl("upcoming")}</Text></Pressable>}</View>} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadRemote} tintColor={ui.accent}/>}/>}
      {tab==="teams"&&<FlatList data={teamList} keyExtractor={team=>team.id} ListHeaderComponent={teamsHeader} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} renderItem={({item:team})=>{
        const active=team.id===widgetTeamId,favorite=favorites.includes(team.id);
        return <View style={[s.card,s.teamRow,active&&s.activeBorder]}>
          <Pressable accessibilityRole="button" accessibilityLabel={pl("profile")+": "+team.name} onPress={()=>{setSelectedMatch(null);setSelectedTeam(team)}} style={[s.inline,s.flex,s.teamSelect]}>
            {teamMark(team)}<Text style={[s.body,s.flex]} numberOfLines={2}>{team.name}</Text>{active&&icon("check",ui.accent)}{icon("chevron")}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t(lang,"filter_favorites")+": "+team.name} accessibilityState={{selected:favorite}} onPress={()=>toggleFavorite(team.id)} style={[s.clearButton,favorite&&s.activeControl]}>{icon("star",favorite?ui.accent:ui.textSecondary)}</Pressable>
        </View>;
      }}/>}
      {tab==="standings"&&<StandingsScreen palette={ui} lang={lang} payload={payload} favorites={favorites}/>}
      {tab==="settings"&&<ScrollView contentContainerStyle={[s.content,s.screenStack]} showsVerticalScrollIndicator={false}>
        <View style={[s.card,s.cardPadding]}>
          <Text style={s.headline}>{t(lang,"section_appearance")}</Text><Text style={s.caption}>{t(lang,"label_theme")}</Text>
          <View style={s.segment}>{glass(DS.radius.lg)}
          {(["system","light","dark"] as ThemeMode[]).map(mode=><Pressable key={mode} accessibilityRole="button" accessibilityState={{selected:themeMode===mode}} onPress={()=>changeTheme(mode)} style={[s.segmentItem,themeMode===mode&&s.activeControl]}><Text style={[s.glassCaption,themeMode===mode&&s.accent]}>{t(lang,"theme_"+mode)}</Text></Pressable>)}
          </View>
        </View>
        <View style={[s.card,s.cardPadding]}>
          <Pressable accessibilityRole="button" accessibilityState={{expanded:homeExpanded}} onPress={()=>setHomeExpanded(v=>!v)} style={s.disclosure}><Text style={s.headline}>{wl("home")}</Text>{icon(homeExpanded?"down":"chevron")}</Pressable>
          {homeExpanded&&<View style={s.controls}>
            <Text style={s.caption}>{wl("defaultFilter")}</Text>
            <View style={{flexDirection:"row",flexWrap:"wrap",gap:DS.spacing.xs}}>{HOME_SCOPES.filter(v=>v!=="my_team"||!!widgetTeamId).map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:homePrefs.start===v}} onPress={()=>void changeHome({...homePrefs,start:v},true)} style={[s.chip,homePrefs.start===v&&s.activeControl]}><Text style={[s.caption,homePrefs.start===v&&s.accent]}>{wl(v==="my_team"?"myTeam":v)}</Text></Pressable>)}</View>
            <Pressable accessibilityRole="switch" accessibilityState={{checked:homePrefs.featured}} onPress={()=>void changeHome({...homePrefs,featured:!homePrefs.featured})} style={s.disclosure}><Text style={s.body}>{wl("featured")}</Text>{icon(homePrefs.featured?"check":"circle",homePrefs.featured?ui.accent:ui.textSecondary)}</Pressable>
            <Text style={s.body}>{wl("leagues")}</Text><Text style={s.caption}>{wl("leaguesHint")}</Text>
            <View style={{flexDirection:"row",flexWrap:"wrap",gap:DS.spacing.xs}}>{HOME_LEAGUES.map(v=><Pressable key={v} accessibilityRole="checkbox" accessibilityState={{checked:homePrefs.leagues.includes(v)}} onPress={()=>void changeHome({...homePrefs,leagues:homePrefs.leagues.includes(v)?homePrefs.leagues.filter(l=>l!==v):[...homePrefs.leagues,v]})} style={[s.chip,homePrefs.leagues.includes(v)&&s.activeControl]}><Text style={[s.caption,homePrefs.leagues.includes(v)&&s.accent]}>{t(lang,"league_"+v)}</Text></Pressable>)}</View>
            <Pressable accessibilityRole="button" onPress={()=>void changeHome(DEFAULT_HOME,true)} style={s.textButton}><Text style={[s.body,s.accent]}>{wl("reset")}</Text></Pressable>
          </View>}
        </View>
        <View style={[s.card,s.cardPadding]}>
          <Text style={s.headline}>{e("reminders")}</Text>
          <Text style={s.caption}>{e("reminderHint")}</Text>
          {REMINDER_OFFSETS.map(offset=><Pressable key={offset} accessibilityRole="checkbox" accessibilityState={{checked:reminderOffsets.includes(offset),disabled:reminderBusy}} disabled={reminderBusy} onPress={()=>{void toggleReminder(offset)}} style={[s.settingRow,s.disclosure]}>
            <View style={s.inline}>{icon("bell")}<Text style={s.body}>{offset===0?pl("kickoff"):e(offset===1440?"day":offset===60?"hour":"minutes")}</Text></View>
            {icon(reminderOffsets.includes(offset)?"check":"circle",reminderOffsets.includes(offset)?ui.accent:ui.textSecondary)}
          </Pressable>)}
          {settingRow(e("pending"),reminderCount===null?"—":String(reminderCount))}
          <View style={s.divider}/>
          <Pressable accessibilityRole="switch" accessibilityState={{checked:scoreAlerts}} onPress={()=>{void toggleScoreAlerts()}} style={s.disclosure}><Text style={s.body}>{cl("alerts")}</Text>{icon(scoreAlerts?"check":"circle",scoreAlerts?ui.accent:ui.textSecondary)}</Pressable>
          <Text style={s.caption}>{remoteAlerts?(lang==="tr"?"Uzaktan bildirim seçiliyken yerel skor bildirimleri tekrar gönderilmez.":"Local score alerts are suppressed while remote alerts are selected."):pl("pushHint")}</Text>
          {automaticPushAvailable()&&<View style={s.controls}>
            <Pressable accessibilityRole="switch" accessibilityState={{checked:remoteAlerts,disabled:remoteBusy,busy:remoteBusy}} disabled={remoteBusy} onPress={()=>{
              if(remoteAlerts){void changeRemoteAlerts(false);return;}
              Alert.alert(lang==="tr"?"Uzaktan maç bildirimleri":"Remote match alerts",lang==="tr"?"Bildirim adresin, favori takımların, bildirim türlerin ve dil tercihin güvenli sunucuda saklanır. İstediğin zaman kapatabilirsin. Doğrulama için uygulamayı açık tut.":"Your notification address, favorite teams, alert types and language are stored on the notification server. You can turn this off at any time. Keep the app open for verification.",[{text:lang==="tr"?"Vazgeç":"Cancel",style:"cancel"},{text:lang==="tr"?"Etkinleştir":"Enable",onPress:()=>void changeRemoteAlerts(true)}]);
            }} style={s.disclosure}><Text style={s.body}>{lang==="tr"?"Uygulama kapalıyken maç bildirimleri":"Match alerts when app is closed"}</Text>{icon(remoteAlerts?"check":"circle",remoteAlerts?ui.accent:ui.textSecondary)}</Pressable>
            <Text style={s.caption}>{remoteBusy?(lang==="tr"?"Bağlantı doğrulanıyor; uygulamayı açık tut.":"Verifying connection; keep the app open."):remoteStatus==="active"?(lang==="tr"?"Etkin · skor kaynağına bağlı, yaklaşık 15 dakika gecikebilir.":"Active · source-dependent updates, may take about 15 minutes."):remoteStatus==="permission"?(lang==="tr"?"Bildirim izni kapalı.":"Notification permission is off."):remoteStatus==="registration"?(lang==="tr"?"Bağlantı yeniden doğrulanmalı.":"Connection needs verification."):remoteStatus==="unavailable"?(lang==="tr"?"Sunucu işlemi doğrulanamadı. Son kayıtlı tercihler geçerli olabilir.":"Could not confirm server operation. Last saved preferences may still apply."):(lang==="tr"?"Favori takımların için doğrulanmış maç ve skor güncellemeleri.":"Verified match and score updates for favorite teams.")}</Text>
            {remoteAlerts&&!remoteBusy&&remoteStatus!==null&&remoteStatus!=="active"&&<Pressable accessibilityRole="button" onPress={()=>void changeRemoteAlerts(true)} style={s.disclosure}><Text style={[s.body,s.accent]}>{lang==="tr"?"Yeniden doğrula":"Verify again"}</Text>{icon("refresh")}</Pressable>}
          </View>}
          {(scoreAlerts||remoteAlerts)&&<View style={s.controls}><Text style={s.caption}>{pl("alertTypes")}</Text>{ALERT_KINDS.map(kind=><Pressable key={kind} accessibilityRole="checkbox" accessibilityState={{checked:alertKinds.includes(kind)}} onPress={()=>void toggleAlertKind(kind)} style={s.disclosure}><Text style={s.body}>{cl(kind)}</Text>{icon(alertKinds.includes(kind)?"check":"circle",alertKinds.includes(kind)?ui.accent:ui.textSecondary)}</Pressable>)}</View>}
        </View>
        <View style={[s.card,s.cardPadding]}>
          <Pressable accessibilityRole="button" accessibilityState={{expanded:watchExpanded}} onPress={()=>setWatchExpanded(v=>!v)} style={s.disclosure}><View style={s.inline}>{icon("watch")}<Text style={s.headline}>{wl("watch")}</Text></View>{icon(watchExpanded?"down":"chevron")}</Pressable>
          {watchExpanded&&<WatchSetup palette={ui} lang={lang}/>}
        </View>
        <View style={[s.card,s.cardPadding]}>
          <Pressable accessibilityRole="button" accessibilityState={{expanded:shortcutsExpanded}} onPress={()=>setShortcutsExpanded(v=>!v)} style={s.disclosure}><Text style={s.headline}>{wl("shortcuts")}</Text>{icon(shortcutsExpanded?"down":"chevron")}</Pressable>
          {shortcutsExpanded&&<View style={s.controls}><Text style={s.caption}>{wl("shortcutsHint")}</Text>{settingRow(wl("nextShortcut"),"matchdial://next")}{settingRow(wl("tableShortcut"),"matchdial://standings")}</View>}
        </View>
        <View style={s.card}>
          <Pressable accessibilityRole="button" accessibilityState={{expanded:languageExpanded}} onPress={()=>setLanguageExpanded(v=>!v)} style={s.languageRow}><View style={s.flex}><Text style={s.headline}>{t(lang,"label_language")}</Text><Text style={s.caption}>{currentLanguage}</Text></View>{icon(languageExpanded?"down":"chevron")}</Pressable>
          {languageExpanded&&LANGUAGE_OPTIONS.map((opt)=><Pressable key={opt.code} accessibilityRole="button" accessibilityState={{selected:lang===opt.code}} onPress={()=>{void changeLang(opt.code);setLanguageExpanded(false)}} style={[s.languageRow,s.borderTop]}><Text style={s.body}>{opt.label}</Text>{lang===opt.code&&icon("check",ui.accent)}</Pressable>)}
        </View>
        <View style={[s.card,s.cardPadding]}>
          <Text style={s.headline}>{t(lang,"section_data")}</Text>
          {settingRow(d("matchCount"),String(payload.matches.length))}
          {settingRow(t(lang,"last_sync"),payload===NO_DATA?"—":date(payload.updatedAt)+" · "+formatTimeTR(payload.updatedAt))}
          {syncError&&<Text accessibilityRole="alert" style={s.caption}>{t(lang,"sync_error")}</Text>}
          {primary(refreshing?d("refreshing"):t(lang,"refresh_now"),()=>{void loadRemote()}, "refresh",refreshing)}
        </View>
        <View style={[s.card,s.cardPadding]}><Pressable accessibilityRole="button" accessibilityState={{expanded:studioExpanded}} onPress={()=>setStudioExpanded(v=>!v)} style={s.disclosure}><Text style={s.headline}>{cl("studio")}</Text>{icon(studioExpanded?"down":"chevron")}</Pressable>
          {studioExpanded&&<WidgetStudio palette={ui} lang={lang} matches={sortedUpcoming} teamId={widgetTeamId} dark={isDark} now={now}/>}
          {!studioExpanded&&<Text style={s.caption}>{cl("studioHint")}</Text>}</View>
        <Text style={s.caption}>{independenceNotice(lang)}</Text>
      </ScrollView>}
      <MatchFilterSheet visible={filterOpen} palette={ui} dark={isDark} reduced={reducedTransparency} lang={lang} filters={filters} leagues={filterLeagues} teamName={widgetTeamId?selectedWidgetTeamName:null} resultCount={displayMatches.length+(showHero?1:0)} followedCount={homePrefs.leagues.length} onChange={setFilters} onFollowedLeagues={()=>{setFilterOpen(false);setHomeExpanded(true);setTab("settings")}} onClose={()=>setFilterOpen(false)}/>
      <Modal visible={!!selectedTeam||!!selectedMatch} transparent animationType="slide" onRequestClose={()=>{setSelectedTeam(null);setSelectedMatch(null)}}>
        <View style={s.modalBackdrop}>
          <Pressable accessibilityRole="button" accessibilityLabel={t(lang,"close")} style={s.flex} onPress={()=>{setSelectedTeam(null);setSelectedMatch(null)}}/>
          {selectedTeam&&<SafeAreaView edges={["bottom"]} style={s.sheet}>
            {glass(DS.radius.xl,true)}
            <ScrollView contentContainerStyle={s.sheetContent} bounces={false}>
              <View style={s.between}><Text accessibilityRole="header" style={[s.title,s.flex]}>{selectedTeam.name}</Text>{iconButton("close",t(lang,"close"),()=>setSelectedTeam(null))}</View>
              {teamStanding(payload,selectedTeam.id)&&<View style={[s.card,s.cardPadding]}>
                {settingRow(cl("standing"),"#"+teamStanding(payload,selectedTeam.id)!.rank+" · "+teamStanding(payload,selectedTeam.id)!.points+" "+cl("points"))}
                {settingRow(wl("played"),String(teamStanding(payload,selectedTeam.id)!.played))}
                {payload.contextAsOf&&<Text style={s.caption}>{[payload.contextSource,payload.contextAsOf].filter(Boolean).join(" · ")}</Text>}
              </View>}
              <Pressable accessibilityRole="switch" accessibilityState={{checked:favorites.includes(selectedTeam.id)}} onPress={()=>void toggleFavorite(selectedTeam.id)} style={s.disclosure}><View style={s.inline}>{icon("star",favorites.includes(selectedTeam.id)?ui.accent:ui.textSecondary)}<Text style={s.body}>{pl("favorite")}</Text></View>{icon(favorites.includes(selectedTeam.id)?"check":"circle")}</Pressable>
              <View style={{gap:DS.spacing.xs}}>
                <Text style={s.headline}>{pl("upcoming")}</Text>
                {teamUpcoming(payload,selectedTeam.id,now).length?teamUpcoming(payload,selectedTeam.id,now).map(m=><Pressable key={m.id} accessibilityRole="button" onPress={()=>{setTab("matches");openMatch(m)}} style={[s.card,s.cardPadding,s.disclosure]}><View style={s.flex}><Text style={s.body}>{m.homeTeam.name} – {m.awayTeam.name}</Text><Text style={s.caption}>{date(m.kickoffUTC)} · {formatTimeTR(m.kickoffUTC)} · {m.channel}</Text></View>{icon("chevron")}</Pressable>):<Text style={s.caption}>{pl("noUpcoming")}</Text>}
              </View>
              <View style={{gap:DS.spacing.xs}}>
                <Text style={s.headline}>{pl("results")}</Text>
                {payload.contextAsOf&&<Text style={s.caption}>{pl("source")}: {[payload.contextSource,payload.contextAsOf].filter(Boolean).join(" · ")}</Text>}
                {teamResults(payload,selectedTeam.id,now).length?teamResults(payload,selectedTeam.id,now).map(r=><View key={r.id} style={[s.card,s.cardPadding,s.between]}><View style={s.flex}><Text style={s.body}>{r.opponent}</Text><Text style={s.caption}>{date(r.kickoffUTC)} · {t(lang,"league_"+r.league)}</Text></View><Text numberOfLines={1} style={[s.headline,s.scoreText,r.result==="W"&&s.accent]}>{r.teamScore}–{r.opponentScore}</Text></View>):<Text style={s.caption}>{cl("missing")}</Text>}
              </View>
              {primary(widgetTeamId===selectedTeam.id?pl("widgetSelected"):pl("widget"),()=>void selectWidgetTeam(selectedTeam.id),"check",widgetTeamId===selectedTeam.id)}
            </ScrollView>
          </SafeAreaView>}
          {selectedMatch&&<SafeAreaView edges={["bottom"]} style={s.sheet}>
            {glass(DS.radius.xl,true)}
            <ScrollView contentContainerStyle={s.sheetContent} bounces={false} keyboardShouldPersistTaps="handled">
              <View style={s.between}><Text accessibilityRole="header" style={[s.headline,s.flex]}>{t(lang,"match_detail")}</Text>{iconButton("close",t(lang,"close"),()=>setSelectedMatch(null))}</View>
              <Text style={s.caption}>{t(lang,"league_"+selectedMatch.league)}{selectedMatch.matchday?" · "+selectedMatch.matchday:""}</Text>
              {matchBoard(selectedMatch)}
              <View style={s.divider}/>
              {settingRow(d("date"),date(selectedMatch.kickoffUTC)+" · "+formatTimeTR(selectedMatch.kickoffUTC))}
              {settingRow(t(lang,"channel"),(selectedMatch.channel==="Yayın bekleniyor"?t(lang,"channel_unconfirmed"):selectedMatch.channel)+(selectedMatch.isFreeToAir?" · "+t(lang,"free_to_air"):""))}
              {selectedMatch.stadium&&settingRow(t(lang,"stadium"),selectedMatch.stadium)}
              {selectedMatch.status==="live"&&<Text style={s.caption}>{isLive(selectedMatch,now)&&selectedMatch.scoreUpdatedAt?cl("freshness")+": "+formatTimeTR(selectedMatch.scoreUpdatedAt)+(selectedMatch.scoreSource?" · "+selectedMatch.scoreSource:""):cl("stale")}</Text>}
              <MatchCenterDetails key={selectedMatch.id} match={selectedMatch} payload={payload} now={now} palette={ui} lang={lang}/>
              <View>
                <Pressable accessibilityRole="button" accessibilityState={{expanded:formExpanded}} onPress={()=>setFormExpanded(v=>!v)} style={s.disclosure}><Text style={s.body}>{cl("standing")}</Text>{icon(formExpanded?"down":"chevron")}</Pressable>
                {formExpanded&&<View style={{gap:DS.spacing.sm}}>
                  {[selectedMatch.homeTeam,selectedMatch.awayTeam].map(team=>{
                    const standing=teamStanding(payload,team.id);
                    return <View key={team.id} style={{gap:DS.spacing.xs}}>
                      <Text style={s.headline}>{team.name}</Text>
                      {standing&&settingRow(cl("standing"),"#"+standing.rank+" · "+standing.points+" "+cl("points"))}
                      {!standing&&<Text style={s.caption}>{cl("missing")}</Text>}
                    </View>;
                  })}
                  {payload.contextAsOf&&<Text style={s.caption}>{cl("context")}: {payload.contextSource??""} · {payload.contextAsOf}</Text>}
                </View>}
              </View>
              <View style={{gap:DS.spacing.xs}}>
                <Pressable accessibilityRole="button" accessibilityState={{expanded:meetingsExpanded}} onPress={()=>setMeetingsExpanded(v=>!v)} style={s.disclosure}><Text style={s.body}>{pl("meetings")}</Text>{icon(meetingsExpanded?"down":"chevron")}</Pressable>
                {meetingsExpanded&&<View style={{gap:DS.spacing.xs}}>
                {headToHead(payload,selectedMatch.homeTeam,selectedMatch.awayTeam,Math.min(now,Date.parse(selectedMatch.kickoffUTC)-1)).length?headToHead(payload,selectedMatch.homeTeam,selectedMatch.awayTeam,Math.min(now,Date.parse(selectedMatch.kickoffUTC)-1)).map(r=><View key={r.id} style={s.settingRow}><Text style={[s.caption,s.flex]}>{date(r.kickoffUTC)} · {r.homeAway==="home"?selectedMatch.homeTeam.shortName:selectedMatch.awayTeam.shortName} – {r.homeAway==="home"?selectedMatch.awayTeam.shortName:selectedMatch.homeTeam.shortName}</Text><Text style={s.body}>{r.homeAway==="home"?r.teamScore:r.opponentScore}–{r.homeAway==="home"?r.opponentScore:r.teamScore}</Text></View>):<Text style={s.caption}>{pl("noMeetings")}</Text>}
                <Text style={s.caption}>{pl("meetingsHint")}</Text></View>}
              </View>
              <View style={s.divider}/>
              <Pressable accessibilityRole="switch" accessibilityState={{checked:trackedIds.includes(selectedMatch.id)}} onPress={()=>{void toggleTracked(selectedMatch.id)}} style={[s.disclosure,s.inline]}>
                {icon("star",trackedIds.includes(selectedMatch.id)?ui.accent:ui.textSecondary)}<Text style={[s.body,s.flex]}>{trackedIds.includes(selectedMatch.id)?(lang==="tr"?"Takip ediliyor":"Following match"):(lang==="tr"?"Maçı takip et":"Follow match")}</Text>{icon(trackedIds.includes(selectedMatch.id)?"check":"circle",trackedIds.includes(selectedMatch.id)?ui.accent:ui.textSecondary)}
              </Pressable>
              <Pressable accessibilityRole="button" disabled={actionBusy} onPress={()=>{void calendarAction(selectedMatch)}} style={[s.disclosure,s.inline]}>
                {icon("calendar")}<Text style={[s.body,s.flex]}>{e("calendar")}</Text>{icon("chevron")}
              </Pressable>
              {liveAvailable()&&<View>
                <Pressable accessibilityRole="button" accessibilityState={{disabled:actionBusy||(!canStartLive(selectedMatch,now)&&liveId!==selectedMatch.id)}} disabled={actionBusy||(!canStartLive(selectedMatch,now)&&liveId!==selectedMatch.id)} onPress={()=>{void liveAction(selectedMatch)}} style={[s.disclosure,s.inline,(!canStartLive(selectedMatch,now)&&liveId!==selectedMatch.id)&&s.disabled]}>
                  {icon("activity")}<Text style={[s.body,s.flex]}>{e(liveId===selectedMatch.id?"stop":"live")}</Text>{icon("chevron")}
                </Pressable>
                <Text style={s.caption}>{liveId===selectedMatch.id&&liveDelivery==="remote"?(lang==="tr"?"Uzaktan skor güncellemesi bağlandı · veri kaynağına göre gecikebilir.":"Remote score updates connected · source-dependent delays."):liveId===selectedMatch.id&&liveDelivery==="pending"?(lang==="tr"?"Uzaktan bağlantı bekleniyor · şimdilik uygulama yenilendiğinde güncellenir.":"Connecting remotely · updates on app refresh for now."):e("liveHint")}</Text>
              </View>}
              {primary(d("shareMatch"),()=>{void shareMatch(selectedMatch)}, "share")}
            </ScrollView>
          </SafeAreaView>}
        </View>
      </Modal>
      <View style={[s.tabBar,{bottom:Math.max(insets.bottom,DS.spacing.xs)}]}>
        {glass(DS.radius.pill,false,true)}
        {([{id:"matches",icon:"calendar"},{id:"teams",icon:"users"},{id:"standings",icon:"trophy"},{id:"settings",icon:"settings"}] as const).map(item=>{
          const active=tab===item.id;
          return <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{selected:active}} onPress={()=>setTab(item.id)} style={({pressed})=>[s.tabItem,active&&(isDark?s.tabActiveDark:s.tabActiveLight),pressed&&s.pressed]}>
            {icon(item.icon,active?ui.accent:ui.textPrimary)}
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={[s.tabLabel,active&&s.accent]}>{item.id==="standings"?wl("standings"):t(lang,"tab_"+item.id)}</Text>
          </Pressable>;
        })}
      </View>
    </SafeAreaView>;
}
export default function App() { return <AppErrorBoundary><SafeAreaProvider><MatchDialApp/></SafeAreaProvider></AppErrorBoundary>; }

function makeStyles(p:Palette) {
  const {spacing:x,radius:r,typography:type,size}=DS;
  return StyleSheet.create({
    safe:{flex:1,backgroundColor:p.canvas},flex:{flex:1,minWidth:0},
    title:{...type.title,color:p.textPrimary},headline:{...type.headline,color:p.textPrimary,flexShrink:1},
    body:{...type.body,color:p.textPrimary,flexShrink:1},caption:{...type.caption,color:p.textSecondary,flexShrink:1},
    glassCaption:{...type.caption,color:p.glassText},centerCaption:{...type.caption,color:p.textSecondary,textAlign:"center"},rightCaption:{...type.caption,color:p.textSecondary,textAlign:"right"},accent:{color:p.accent},
    header:{flexDirection:"row",alignItems:"center",gap:x.sm,paddingHorizontal:x.md,paddingVertical:x.sm},
    content:{paddingHorizontal:x.md,paddingBottom:x.xl+x.xl+x.sm},
    screenStack:{gap:x.md},controls:{gap:x.xs},card:{backgroundColor:p.surface,borderWidth:1,borderColor:p.border,borderRadius:r.lg,overflow:"hidden"},
    cardPadding:{padding:x.sm,gap:x.sm},hero:{padding:x.sm,gap:x.xs},heroChannel:{justifyContent:"center"},matchHeader:{gap:x.sm},
    between:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:x.xs},
    inline:{flexDirection:"row",alignItems:"center",gap:x.xs},
    board:{flexDirection:"row",alignItems:"flex-start",gap:x.xs,paddingVertical:x.xs},
    boardTeam:{flex:1,gap:x.xs,alignItems:"center"},teamName:{...type.body,color:p.textPrimary,textAlign:"center"},
    boardCenter:{flex:1.2,alignItems:"center",gap:x.xs},
    boardTime:{...type.title,color:p.textPrimary,fontVariant:["tabular-nums"],textAlign:"center"},
    divider:{height:StyleSheet.hairlineWidth,backgroundColor:p.border},
    search:{minHeight:size.target,flexDirection:"row",alignItems:"center",gap:x.xs,paddingHorizontal:x.sm,borderRadius:r.lg},
    input:{...type.body,color:p.textPrimary,flex:1,minHeight:size.target,paddingVertical:x.xs},
    iconButton:{width:size.target,height:size.target,borderRadius:r.lg,alignItems:"center",justifyContent:"center"},
    clearButton:{width:size.target,height:size.target,borderRadius:r.md,alignItems:"center",justifyContent:"center"},
    scopeItem:{minWidth:0,paddingHorizontal:4},scopeText:{...type.body,color:p.glassText,textAlign:"center"},summary:{paddingHorizontal:0},
    toolActive:{borderRadius:r.lg},badge:{position:"absolute",top:0,right:0,minWidth:18,height:18,borderRadius:9,paddingHorizontal:4,alignItems:"center",justifyContent:"center",backgroundColor:p.accent},
    badgeText:{...type.caption,color:p.onAccent,fontWeight:"600"},
    chip:{paddingHorizontal:x.sm,minHeight:size.target,justifyContent:"center",alignItems:"center",borderRadius:r.md},
    activeControl:{backgroundColor:p.accentSoft},activeBorder:{borderColor:p.accent},
    dateHeading:{...type.caption,color:p.textSecondary,marginTop:x.md,marginBottom:x.xs},
    matchRow:{flexDirection:"row",alignItems:"center",padding:x.sm,gap:x.sm,marginBottom:x.xs},
    highlightRow:{borderLeftWidth:3,borderLeftColor:p.accent},
    matchTeams:{flex:1,minWidth:0,gap:x.xs},matchRight:{minWidth:76,maxWidth:112,flexShrink:0,alignItems:"flex-end",gap:x.xs},scoreText:{flexShrink:0,minWidth:20,textAlign:"right",fontVariant:["tabular-nums"]},
    rowTime:{...type.headline,color:p.textPrimary,fontVariant:["tabular-nums"],textAlign:"right"},
    empty:{paddingVertical:x.lg,gap:x.xs},teamRow:{flexDirection:"row",alignItems:"center",gap:x.xs,padding:x.xs,marginTop:x.xs},
    teamSelect:{minHeight:size.target,paddingHorizontal:x.xs},
    textButton:{minHeight:size.target,justifyContent:"center",alignItems:"flex-start",paddingHorizontal:x.xs},
    segment:{flexDirection:"row",padding:x.xs,gap:x.xs,borderRadius:r.lg},
    segmentItem:{flex:1,minHeight:size.target,alignItems:"center",justifyContent:"center",borderRadius:r.md,paddingHorizontal:x.xs},
    languageRow:{minHeight:size.target,flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:x.xs,padding:x.sm},
    borderTop:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:p.border},
    settingRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:x.sm},
    settingValue:{...type.body,color:p.textPrimary,textAlign:"right",maxWidth:"65%",flexShrink:1},
    primary:{minHeight:size.target,borderRadius:r.md,backgroundColor:p.accent,flexDirection:"row",alignItems:"center",justifyContent:"center",padding:x.sm,gap:x.xs},
    primaryText:{...type.body,color:p.onAccent,textAlign:"center",flexShrink:1},pressed:{opacity:0.82},disabled:{opacity:0.65},
    modalBackdrop:{flex:1,backgroundColor:"rgba(0,0,0,0.45)",justifyContent:"flex-end"},
    sheet:{borderTopLeftRadius:r.xl,borderTopRightRadius:r.xl,maxHeight:"88%",overflow:"hidden"},
    sheetContent:{padding:x.md,paddingBottom:x.lg,gap:x.md},
    disclosure:{minHeight:size.target,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
    formRow:{flexDirection:"row",gap:x.xs},formCell:{flex:1,minWidth:0,alignItems:"center",paddingVertical:x.xs,paddingHorizontal:4,gap:x.xs,borderRadius:r.sm,backgroundColor:p.surfaceElevated,overflow:"hidden"},
    tabBar:{position:"absolute",bottom:x.xs,left:x.sm,right:x.sm,borderRadius:r.pill,paddingHorizontal:6,paddingVertical:6,flexDirection:"row",gap:4,shadowColor:"#000",shadowOffset:{width:0,height:10},shadowOpacity:0.28,shadowRadius:22,elevation:10},
    tabItem:{flex:1,minWidth:0,minHeight:size.target+12,justifyContent:"center",alignItems:"center",borderRadius:r.pill,gap:3,paddingTop:8,paddingBottom:9,paddingHorizontal:4},
    tabActiveDark:{backgroundColor:"rgba(255,255,255,0.14)",borderWidth:StyleSheet.hairlineWidth,borderColor:"rgba(255,255,255,0.22)"},
    tabActiveLight:{backgroundColor:"rgba(255,255,255,0.68)",borderWidth:StyleSheet.hairlineWidth,borderColor:"rgba(255,255,255,0.92)"},
    tabLabel:{...type.caption,color:p.textPrimary,textAlign:"center",fontWeight:"600",width:"100%"},
  });
}
