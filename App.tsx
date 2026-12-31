import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  FlatList,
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
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Localization from "expo-localization";
import { StatusBar } from "expo-status-bar";
import seedMatches from "./data/matches.json";
import { DS, Palette, ThemeMode } from "./src/theme/designSystem";
import { LANGUAGE_OPTIONS, LanguageCode, t } from "./src/i18n/translations";
import { MatchesPayload, MatchItem, TeamInfo, TeamRecentResult } from "./src/types/match";
import { designLabel } from "./src/i18n/designLabels";
import { syncWidgetData } from "./src/utils/widgetSync";
import { FixtureFilter, filterFixtures, istanbulDay, upcomingFixtures } from "./src/utils/fixtures";

const REMOTE_URL = "https://raw.githubusercontent.com/kaplanmustafa/MatchDial/main/data/matches.json";
const KEY_FAVS = "matchdial_favs_v1";
const KEY_THEME = "matchdial_theme_v1";
const KEY_LANG = "matchdial_lang_v1";
const KEY_CACHE = "matchdial_cache_v1";
const KEY_WIDGET_TEAM = "matchdial_widget_team_v1";

type Tab = "matches" | "teams" | "settings";
type Filter = FixtureFilter;

interface ClubPalette {
  accentBg: string;
  accentText: string;
  accentMuted: string;
  darkBg: string;
  darkSurface: string;
  darkText: string;
  darkMuted: string;
  pillBorder: string;
}

const DEFAULT_CLUB: ClubPalette = {
  accentBg: "#29C282",
  accentText: "#062116",
  accentMuted: "#0E3D29",
  darkBg: "#111A24",
  darkSurface: "#192533",
  darkText: "#F5F8FA",
  darkMuted: "rgba(245, 248, 250, 0.68)",
  pillBorder: "rgba(245, 248, 250, 0.35)",
};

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

function getClubPalette(teamKey: string | null | undefined): ClubPalette {
  if (!teamKey) return DEFAULT_CLUB;
  const k = normalizeTR(teamKey);
  if (k.includes("galatasaray")) {
    return {
      accentBg: "#FCB80A",
      accentText: "#470D17",
      accentMuted: "#6B241F",
      darkBg: "#4F0F1C",
      darkSurface: "#5E1423",
      darkText: "#FFFFFF",
      darkMuted: "rgba(255,255,255,0.74)",
      pillBorder: "rgba(255,255,255,0.58)",
    };
  }
  if (k.includes("fenerbahce")) {
    return {
      accentBg: "#FFD60D",
      accentText: "#0D1F47",
      accentMuted: "#21386B",
      darkBg: "#0D1F47",
      darkSurface: "#152B5C",
      darkText: "#FFFFFF",
      darkMuted: "rgba(255,255,255,0.74)",
      pillBorder: "rgba(255,255,255,0.55)",
    };
  }
  if (k.includes("besiktas")) {
    return {
      accentBg: "#EBEEF2",
      accentText: "#14161A",
      accentMuted: "#474C57",
      darkBg: "#14161B",
      darkSurface: "#1F2229",
      darkText: "#FFFFFF",
      darkMuted: "rgba(255,255,255,0.70)",
      pillBorder: "rgba(255,255,255,0.48)",
    };
  }
  if (k.includes("trabzonspor")) {
    return {
      accentBg: "#5CB8E6",
      accentText: "#420A21",
      accentMuted: "#571A33",
      darkBg: "#520D26",
      darkSurface: "#631230",
      darkText: "#FFFFFF",
      darkMuted: "rgba(255,255,255,0.74)",
      pillBorder: "rgba(255,255,255,0.55)",
    };
  }
  if (k.includes("konyaspor")) {
    return {
      accentBg: "#EDF5EE",
      accentText: "#0D522E",
      accentMuted: "#2E6B47",
      darkBg: "#0D4D2B",
      darkSurface: "#135E36",
      darkText: "#FFFFFF",
      darkMuted: "rgba(255,255,255,0.76)",
      pillBorder: "rgba(255,255,255,0.55)",
    };
  }
  if (k.includes("goztepe")) {
    return {
      accentBg: "#FAC214",
      accentText: "#6B0D14",
      accentMuted: "#801F24",
      darkBg: "#800D1A",
      darkSurface: "#941221",
      darkText: "#FFFFFF",
      darkMuted: "rgba(255,255,255,0.76)",
      pillBorder: "rgba(255,255,255,0.55)",
    };
  }
  if (k.includes("basaksehir") || k.includes("istanbul bb")) {
    return {
      accentBg: "#F5701C",
      accentText: "#0F1F42",
      accentMuted: "#2E385C",
      darkBg: "#121F45",
      darkSurface: "#1B2C59",
      darkText: "#FFFFFF",
      darkMuted: "rgba(255,255,255,0.74)",
      pillBorder: "rgba(255,255,255,0.52)",
    };
  }
  if (k.includes("samsunspor")) {
    return {
      accentBg: "#F5F5F7",
      accentText: "#8C0F1A",
      accentMuted: "#9E2E38",
      darkBg: "#850D1A",
      darkSurface: "#991221",
      darkText: "#FFFFFF",
      darkMuted: "rgba(255,255,255,0.76)",
      pillBorder: "rgba(255,255,255,0.55)",
    };
  }
  return DEFAULT_CLUB;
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
        <View style={{ flex: 1, backgroundColor: "#0D1217", padding: 24, justifyContent: "center" }}>
          <Text style={{ color: "#29C282", fontSize: 22, fontWeight: "800", marginBottom: 8 }}>
            MatchDial
          </Text>
          <Text style={{ color: "#F2F7FA", fontSize: 15, fontWeight: "700", marginBottom: 8 }}>
            Başlatma hatası algılandı:
          </Text>
          <Text style={{ color: "#F04C59", fontSize: 13 }}>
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
  const systemScheme = useColorScheme();
  const [tab, setTab] = useState<Tab>("matches");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [payload, setPayload] = useState<MatchesPayload>(seedMatches as MatchesPayload);
  const [favorites, setFavorites] = useState<string[]>(["galatasaray", "fenerbahce", "besiktas"]);
  const [widgetTeamId, setWidgetTeamId] = useState<string | null>(null);
  const [themeMode, setThemeMode] = useState<ThemeMode>("dark");
  const [lang, setLang] = useState<LanguageCode>(detectDeviceLanguage());
  const [refreshing, setRefreshing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<MatchItem | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const isDark = themeMode === "system" ? systemScheme === "dark" : themeMode === "dark";
  const club = useMemo(() => getClubPalette(widgetTeamId), [widgetTeamId]);

  const ui = isDark ? DS.palettes.dark : DS.palettes.light;
  const s = useMemo(() => makeStyles(ui), [ui]);
  const [teamSearch, setTeamSearch] = useState("");
  const [now, setNow] = useState(Date.now());
  const inFlight = useRef(false);
  const lastFetch = useRef(0);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const d = (key: Parameters<typeof designLabel>[1]) => designLabel(lang, key);

  const loadRemote = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    lastFetch.current = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    setRefreshing(true);
    setSyncError(false);
    try {
      const res = await fetch(REMOTE_URL, { headers: { Accept: "application/json", "Cache-Control": "no-cache" }, signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as MatchesPayload;
      if (Array.isArray(json.matches) && Number.isFinite(Date.parse(json.updatedAt))) {
        setPayload(current => Date.parse(json.updatedAt) >= Date.parse(current.updatedAt) ? json : current);
        const cache = await AsyncStorage.getItem(KEY_CACHE).catch(() => null);
        let cachedTime = 0;
        try { cachedTime = cache ? Date.parse(JSON.parse(cache).updatedAt) || 0 : 0; } catch { /* invalid cache */ }
        if (Date.parse(json.updatedAt) >= Math.max(cachedTime, Date.parse((seedMatches as MatchesPayload).updatedAt) || 0)) {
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
        const [f, th, l, cache, wt] = await Promise.all([
          AsyncStorage.getItem(KEY_FAVS),
          AsyncStorage.getItem(KEY_THEME),
          AsyncStorage.getItem(KEY_LANG),
          AsyncStorage.getItem(KEY_CACHE),
          AsyncStorage.getItem(KEY_WIDGET_TEAM),
        ]);
        if (f) {
          const parsedFavs = JSON.parse(f);
          if (Array.isArray(parsedFavs)) setFavorites(parsedFavs);
        }
        if (th === "system" || th === "light" || th === "dark") setThemeMode(th);
        if (l && LANGUAGE_OPTIONS.some((o) => o.code === l)) setLang(l as LanguageCode);
        if (wt && wt !== "all") { setWidgetTeamId(wt); setFilter("my_team"); }
        if (cache) {
          const parsedCache = JSON.parse(cache);
          if (parsedCache && Array.isArray(parsedCache.matches) && Date.parse(parsedCache.updatedAt) >= Date.parse((seedMatches as MatchesPayload).updatedAt)) setPayload(parsedCache);
        }
      } catch {
        // Keep bundled seed matches
      } finally {
        setHydrated(true);
        loadRemote();
      }
    })();
  }, [loadRemote]);

  useEffect(() => {
    if (!hydrated) return;
    const refreshIfDue = () => {
      if (AppState.currentState === "active" && Date.now() - lastFetch.current >= 5 * 60000) void loadRemote();
    };
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") { setNow(Date.now()); refreshIfDue(); }
    });
    const timer = setInterval(refreshIfDue, 5 * 60000);
    return () => { subscription.remove(); clearInterval(timer); };
  }, [hydrated, loadRemote]);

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

  const selectWidgetTeam = async (id: string | null) => {
    setWidgetTeamId(id);
    setFilter(id ? "my_team" : "all");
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
    return [...map.values()].sort((a, b) => {
      if (a.country === "TR" && b.country !== "TR") return -1;
      if (a.country !== "TR" && b.country === "TR") return 1;
      return a.name.localeCompare(b.name);
    });
  }, [payload]);

  const sortedUpcoming = useMemo(() => upcomingFixtures(payload.matches, now), [payload, now]);

  const heroMatch = useMemo(() => {
    if (widgetTeamId) {
      const wt = sortedUpcoming.find(
        (m) => m.homeTeam.id === widgetTeamId || m.awayTeam.id === widgetTeamId
      );
      return wt;
    }
    return (
      sortedUpcoming.find((m) => favorites.includes(m.homeTeam.id) || favorites.includes(m.awayTeam.id)) ??
      sortedUpcoming[0]
    );
  }, [sortedUpcoming, widgetTeamId, favorites]);

  const recentForm = useMemo(() => {
    const key = widgetTeamId ?? (heroMatch && favorites.includes(heroMatch.awayTeam.id) ? heroMatch.awayTeam.id : heroMatch?.homeTeam.id) ?? null;
    return findRecentResults(payload, key);
  }, [payload, widgetTeamId, heroMatch, favorites]);

  const showHero = !search.trim() && (filter === "all" || filter === "my_team") && !!heroMatch;
  const filteredMatches = useMemo(() => filterFixtures(sortedUpcoming, {
    filter, selectedTeamId: widgetTeamId, favorites, query: search, now,
    featuredId: showHero ? heroMatch?.id : undefined,
    leagueName: league => t(lang, "league_" + league),
  }), [sortedUpcoming, filter, widgetTeamId, favorites, search, now, showHero, heroMatch, lang]);

  const filters: { id: Filter; label: string }[] = [
    ...(widgetTeamId ? [{ id: "my_team" as const, label: d("myTeam") }] : []),
    { id: "all", label: t(lang, "filter_all") },
    { id: "today", label: t(lang, "today") },
    { id: "free", label: t(lang, "free_to_air") },
    { id: "favorites", label: t(lang, "filter_favorites") },
    { id: "super_cup", label: t(lang, "league_super_cup") },
    { id: "turkish_cup", label: t(lang, "league_turkish_cup") },
    { id: "super_lig", label: t(lang, "league_super_lig") },
    { id: "champions_league", label: "UCL" },
    { id: "europa_league", label: "UEL" },
    { id: "conference_league", label: "UECL" },
  ];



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
    const message = [
      m.homeTeam.name + " – " + m.awayTeam.name,
      t(lang, "league_" + m.league),
      date(m.kickoffUTC) + " · " + formatTimeTR(m.kickoffUTC) + " (TR / UTC+3)",
      t(lang, "channel") + ": " + m.channel + (m.isFreeToAir ? " · " + t(lang, "free_to_air") : ""),
      m.stadium ? t(lang, "stadium") + ": " + m.stadium : null,
      "MatchDial",
    ].filter(Boolean).join("\n");
    try { await Share.share({ message }); } catch { Alert.alert("MatchDial", d("shareError")); }
  };
  const score = (m: MatchItem) => m.homeScore != null && m.awayScore != null && (m.status === "live" || m.status === "finished");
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
    if (m.status === "live") return [t(lang, "live"), m.displayClock].filter(Boolean).join(" · ");
    if (m.status === "finished") return t(lang, "finished");
    if (new Date(m.kickoffUTC).getTime() <= now) return d("scheduled");
    return date(m.kickoffUTC);
  };
  const badge = (team: TeamInfo, large = false) => {
    const pal = getClubPalette(team.id);
    return <View style={[s.teamMark, large && s.teamMarkLarge, { backgroundColor: pal.darkBg, borderColor: pal.accentBg }]}>
      <Text style={[s.markText, large && s.markTextLarge, {color: pal.accentBg}]} numberOfLines={1} adjustsFontSizeToFit>{team.shortName || team.name.slice(0, 3).toUpperCase()}</Text>
    </View>;
  };
  const searchField = (value: string, change: (v: string) => void, placeholder: string) => (
    <View style={s.search}>
      <Text style={s.searchIcon}>⌕</Text>
      <TextInput accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor={ui.textSecondary} value={value} onChangeText={change} style={s.input} autoCorrect={false} />
      {value !== "" && <Pressable accessibilityRole="button" accessibilityLabel={t(lang,"close")} onPress={() => change("")} style={s.iconButton}><Text style={s.muted}>×</Text></Pressable>}
    </View>
  );
  const matchBoard = (m: MatchItem) => (
    <View style={s.board}>
      <View style={s.boardTeam}>{badge(m.homeTeam, true)}<Text style={s.boardName} numberOfLines={2}>{m.homeTeam.name}</Text></View>
      <View style={s.boardCenter}>
        <Text style={s.boardTime} adjustsFontSizeToFit numberOfLines={1}>{score(m) ? [m.homeScore, m.awayScore].join(" – ") : formatTimeTR(m.kickoffUTC)}</Text>
        <Text style={s.mutedSmall} numberOfLines={2}>{statusText(m)}</Text>
      </View>
      <View style={s.boardTeam}>{badge(m.awayTeam, true)}<Text style={s.boardName} numberOfLines={2}>{m.awayTeam.name}</Text></View>
    </View>
  );
  const matchCard = (m: MatchItem) => (
    <Pressable accessibilityRole="button" accessibilityLabel={m.homeTeam.name + " – " + m.awayTeam.name} onPress={() => setSelectedMatch(m)} style={({pressed}) => [s.card, s.hero, pressed && s.pressed]}>
      <View style={[s.accentLine, {backgroundColor: club.accentBg}]} />
      <View style={s.between}><Text style={s.eyebrow}>{t(lang, "league_" + m.league)}</Text><Text style={s.chevron}>›</Text></View>
      {matchBoard(m)}
      <Text style={s.selected}>{countdown(m)}</Text>
      <View style={s.divider}/>
      <View style={[s.between, {gap: DS.spacing.xs, flexWrap: "wrap"}]}>
        <View style={s.inline}><Text style={s.mutedSmall}>{t(lang, "channel")}</Text><Text style={s.strong}>{m.channel}</Text></View>
        {m.isFreeToAir && <View style={s.freeBadge}><Text style={s.freeText}>{t(lang, "free_to_air")}</Text></View>}
      </View>
    </Pressable>
  );
  const section = (title: string, trailing?: React.ReactNode) => <View style={s.between}><Text style={s.sectionTitle}>{title}</Text>{trailing}</View>;
  const selectedTeam = allTeams.find(team => team.id === widgetTeamId);
  const teamList = allTeams.filter(team => normalizeTR(team.name + " " + team.shortName).includes(normalizeTR(teamSearch.trim()))).sort((a,b) => Number(b.id === widgetTeamId) - Number(a.id === widgetTeamId) || Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)));
  const header = (
    <View style={s.header}>
      <View style={{flex:1}}>
        <View style={s.inline}><View style={[s.brandMark, {backgroundColor: ui.brand}]} /><Text style={s.brand}>MatchDial</Text></View>
        <Text style={s.pageTitle}>{t(lang, "tab_" + tab)}</Text>
      </View>
      {tab === "matches" && <Pressable accessibilityRole="button" accessibilityLabel={t(lang,"refresh_now")} disabled={refreshing} onPress={loadRemote} style={s.iconButton}><Text style={s.refresh}>{refreshing ? "…" : "↻"}</Text></Pressable>}
    </View>
  );
  const matchHeader = (
    <View style={s.stack}>
      {widgetTeamId && <Pressable accessibilityRole="button" onPress={() => setTab("teams")} style={[s.card,s.focusRow]}>
        {selectedTeam && badge(selectedTeam)}<View style={{flex:1}}><Text style={s.mutedSmall}>{d("myTeam")}</Text><Text style={s.strong}>{selectedWidgetTeamName}</Text></View><Text style={s.chevron}>›</Text>
      </Pressable>}
      {showHero && heroMatch && <>
        {section(d("next"))}
        {matchCard(heroMatch)}
        {recentForm.length > 0 && <View style={[s.card,s.formCard]}>
          {section(d("recent"))}
          <View style={s.formRow}>{recentForm.map(r => <View key={r.id} accessible accessibilityLabel={r.opponent + " " + r.teamScore + " – " + r.opponentScore} style={[s.formCell,{backgroundColor:r.result==="W"?ui.freeBadgeSoft:ui.surfaceElevated}]}><Text style={[s.formScore,{color:r.result==="W"?ui.freeBadge:r.result==="L"?ui.danger:ui.textPrimary}]}>{r.teamScore}–{r.opponentScore}</Text><Text style={s.mutedSmall} numberOfLines={1}>{r.opponent}</Text></View>)}</View>
        </View>}
      </>}
      {searchField(search,setSearch,t(lang,"search_matches"))}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {filters.map(f => <Pressable key={f.id} accessibilityRole="button" accessibilityState={{selected:filter===f.id}} onPress={() => setFilter(f.id)} style={[s.chip,filter===f.id && s.chipActive]}><Text style={[s.chipText,filter===f.id && s.chipTextActive]}>{f.label}</Text></Pressable>)}
      </ScrollView>
      {syncError && <Text style={s.warning}>{t(lang,"sync_error")}</Text>}
      {section(d("fixture"), <Text style={s.mutedSmall}>{filteredMatches.length} · {d("matchCount")}</Text>)}
    </View>
  );
  const rowMatch = ({item:m,index}: {item:MatchItem;index:number}) => {
    const showDate = index===0 || istanbulDay(filteredMatches[index-1].kickoffUTC)!==istanbulDay(m.kickoffUTC);
    return <View>
      {showDate && <Text style={s.dateHeading}>{dayHeading(m.kickoffUTC)}</Text>}
      <Pressable accessibilityRole="button" accessibilityLabel={m.homeTeam.name + " – " + m.awayTeam.name} onPress={() => setSelectedMatch(m)} style={({pressed}) => [s.card,s.matchRow,pressed && s.pressed]}>
        <View style={s.matchTeams}>
          <View style={s.inline}>{badge(m.homeTeam)}<Text style={s.rowTeam} numberOfLines={2}>{m.homeTeam.name}</Text>{score(m) && <Text style={s.strong}>{m.homeScore}</Text>}</View>
          <View style={s.inline}>{badge(m.awayTeam)}<Text style={s.rowTeam} numberOfLines={2}>{m.awayTeam.name}</Text>{score(m) && <Text style={s.strong}>{m.awayScore}</Text>}</View>
          <Text style={s.mutedSmall} numberOfLines={1}>{t(lang,"league_"+m.league)}</Text>
        </View>
        <View style={s.matchRight}><Text style={s.rowTime}>{formatTimeTR(m.kickoffUTC)}</Text><Text style={s.mutedSmall} numberOfLines={2}>{shortChannel(m.channel)}</Text>{m.isFreeToAir && <Text style={s.freeText}>{t(lang,"free_to_air")}</Text>}{m.status==="live" && <Text style={s.warning}>{t(lang,"live")}</Text>}</View>
      </Pressable>
    </View>;
  };
  const settingRow = (label:string,value:string) => <View style={s.settingRow}><Text style={s.muted}>{label}</Text><Text style={s.settingValue}>{value}</Text></View>;
  return (
    <SafeAreaProvider>
      <SafeAreaView edges={["top","left","right","bottom"]} style={s.safe}>
        <StatusBar style={isDark?"light":"dark"} />
        {header}
        {tab==="matches" && <FlatList data={filteredMatches} keyExtractor={m=>m.id} renderItem={rowMatch} ListHeaderComponent={matchHeader} ListEmptyComponent={<View style={[s.card,s.empty]}><Text style={s.muted}>{t(lang,"empty_matches")}</Text></View>} contentContainerStyle={s.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadRemote} tintColor={ui.brand}/>} />}
        {tab==="teams" && <FlatList data={teamList} keyExtractor={team=>team.id} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          ListHeaderComponent={<View style={s.stack}>
            <View style={[s.card,s.formCard]}>{section(d("widgetTeam"))}<Text style={s.muted}>{d("widgetHint")}</Text>
              <View style={s.between}>{selectedTeam && badge(selectedTeam,true)}<Text style={[s.strong,{flex:1}]}>{selectedWidgetTeamName??d("allTeams")}</Text>{widgetTeamId && <Pressable accessibilityRole="button" onPress={()=>selectWidgetTeam(null)} style={s.chip}><Text style={s.chipText}>{t(lang,"filter_all")}</Text></Pressable>}</View>
            </View>
            {searchField(teamSearch,setTeamSearch,t(lang,"search_teams"))}
            {section(d("allTeams"),<Text style={s.mutedSmall}>{favorites.length} {t(lang,"filter_favorites")}</Text>)}
          </View>}
          renderItem={({item:team})=>{const active=team.id===widgetTeamId;const favorite=favorites.includes(team.id);return <View style={[s.card,s.teamRow,active&&{borderColor:ui.brand}]}>
            <Pressable accessibilityRole="button" accessibilityState={{selected:active}} onPress={()=>selectWidgetTeam(active?null:team.id)} style={[s.inline,{flex:1}]}>
              {badge(team)}<Text style={[s.strong,{flex:1}]} numberOfLines={2}>{team.name}</Text><Text style={active?s.selected:s.mutedSmall}>{active?"✓ "+d("selected"):d("select")}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t(lang,"filter_favorites")+": "+team.name} accessibilityState={{selected:favorite}} onPress={()=>toggleFavorite(team.id)} style={s.iconButton}><Text style={[s.star,{color:favorite?ui.warning:ui.textSecondary}]}>{favorite?"★":"☆"}</Text></Pressable>
          </View>;}}
        />}
        {tab==="settings" && <ScrollView contentContainerStyle={[s.content,s.stack]} showsVerticalScrollIndicator={false}>
          {section(t(lang,"section_appearance"))}
          <View style={[s.card,s.formCard]}><Text style={s.strong}>{t(lang,"label_theme")}</Text><View style={s.segment}>
            {(["system","light","dark"] as ThemeMode[]).map(mode=><Pressable key={mode} accessibilityRole="button" accessibilityState={{selected:themeMode===mode}} onPress={()=>changeTheme(mode)} style={[s.segmentItem,themeMode===mode&&s.chipActive]}><Text style={[s.chipText,themeMode===mode&&s.chipTextActive]}>{t(lang,"theme_"+mode)}</Text></Pressable>)}
          </View></View>
          {section(t(lang,"label_language"))}
          <View style={s.card}>{LANGUAGE_OPTIONS.map((opt,i)=><Pressable key={opt.code} accessibilityRole="button" accessibilityState={{selected:lang===opt.code}} style={[s.languageRow,i>0&&s.borderTop]} onPress={()=>changeLang(opt.code)}><Text style={s.strong}>{opt.label}</Text><Text style={s.selected}>{lang===opt.code?"✓":""}</Text></Pressable>)}</View>
          {section(t(lang,"section_data"))}
          <View style={[s.card,s.formCard]}>{settingRow(d("matchCount"),String(payload.matches.length))}{settingRow(t(lang,"last_sync"),date(payload.updatedAt)+" · "+formatTimeTR(payload.updatedAt))}
            {syncError && <Text style={s.warning}>{t(lang,"sync_error")}</Text>}
            <Pressable accessibilityRole="button" disabled={refreshing} onPress={loadRemote} style={s.primary}><Text style={s.primaryText}>{refreshing?d("refreshing"):t(lang,"refresh_now")}</Text></Pressable>
          </View>
          {section(d("widgetTeam"))}<View style={[s.card,s.formCard]}><Text style={s.muted}>{t(lang,"widget_guide")}</Text></View>
        </ScrollView>}
        <Modal visible={!!selectedMatch} transparent animationType="slide" onRequestClose={()=>setSelectedMatch(null)}>
          <View style={s.modalBackdrop}>
            <Pressable accessibilityRole="button" accessibilityLabel={t(lang,"close")} style={{flex:1}} onPress={()=>setSelectedMatch(null)}/>
            {selectedMatch && <SafeAreaView edges={["bottom"]} style={s.sheet}>
              <ScrollView contentContainerStyle={s.sheetContent} bounces={false}>
                <View style={s.sheetHandle}/>
                {section(t(lang,"match_detail"),<Pressable accessibilityRole="button" accessibilityLabel={t(lang,"close")} style={s.iconButton} onPress={()=>setSelectedMatch(null)}><Text style={s.refresh}>×</Text></Pressable>)}
                <Text style={s.eyebrow}>{t(lang,"league_"+selectedMatch.league)}{selectedMatch.matchday?" · "+selectedMatch.matchday:""}</Text>
                {matchBoard(selectedMatch)}<View style={s.divider}/>
                {settingRow(d("date"),date(selectedMatch.kickoffUTC)+" · "+formatTimeTR(selectedMatch.kickoffUTC))}
                {settingRow(t(lang,"channel"),selectedMatch.channel+(selectedMatch.isFreeToAir?" · "+t(lang,"free_to_air"):""))}
                {selectedMatch.stadium&&settingRow(t(lang,"stadium"),selectedMatch.stadium)}
                <Pressable accessibilityRole="button" onPress={()=>shareMatch(selectedMatch)} style={s.primary}><Text style={s.primaryText}>{d("shareMatch")}</Text></Pressable>
                <Pressable accessibilityRole="button" onPress={()=>setSelectedMatch(null)} style={s.secondary}><Text style={s.secondaryText}>{t(lang,"close")}</Text></Pressable>
              </ScrollView>
            </SafeAreaView>}
          </View>
        </Modal>
        <View style={s.tabBar}>{([{id:"matches",icon:"◷"},{id:"teams",icon:"☆"},{id:"settings",icon:"⚙"}] as const).map(item=><Pressable key={item.id} accessibilityRole="tab" accessibilityState={{selected:tab===item.id}} onPress={()=>setTab(item.id)} style={s.tabItem}><View style={[s.tabIcon,tab===item.id&&s.tabIconActive]}><Text style={[s.tabGlyph,tab===item.id&&s.tabGlyphActive]}>{item.icon}</Text></View><Text style={[s.tabLabel,tab===item.id&&s.selected]} numberOfLines={1}>{t(lang,"tab_"+item.id)}</Text></Pressable>)}</View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
export default function App() { return <AppErrorBoundary><MatchDialApp /></AppErrorBoundary>; }

function makeStyles(p: Palette) {
  const {spacing:x,radius:r,typography:type}=DS;
  return StyleSheet.create({
    safe:{flex:1,backgroundColor:p.canvas},
    header:{flexDirection:"row",alignItems:"center",paddingHorizontal:x.lg,paddingTop:x.xs,paddingBottom:x.md,gap:x.sm},
    brandMark:{width:9,height:9,borderRadius:3}, brand:{...type.caption,color:p.textSecondary,letterSpacing:1},
    pageTitle:{...type.display,color:p.textPrimary,letterSpacing:-1,marginTop:x.xxs},
    content:{paddingHorizontal:x.lg,paddingBottom:x.xl},
    stack:{gap:x.md}, card:{backgroundColor:p.surface,borderWidth:1,borderColor:p.border,borderRadius:r.lg},
    hero:{overflow:"hidden",padding:x.md,gap:x.md},accentLine:{height:3,position:"absolute",top:0,left:0,right:0},
    between:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:x.sm},
    inline:{flexDirection:"row",alignItems:"center",gap:x.xs},
    sectionTitle:{...type.title,fontSize:18,color:p.textPrimary,flexShrink:1},eyebrow:{...type.callout,color:p.textSecondary,flexShrink:1},
    chevron:{fontSize:24,color:p.textSecondary},strong:{...type.headline,color:p.textPrimary,flexShrink:1},
    muted:{...type.body,color:p.textSecondary},mutedSmall:{...type.caption,color:p.textSecondary,flexShrink:1},
    board:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:x.xs,paddingVertical:x.xs},
    boardTeam:{flex:1,alignItems:"center",gap:x.xs},boardName:{...type.callout,color:p.textPrimary,textAlign:"center",minHeight:34},
    boardCenter:{flex:1.15,alignItems:"center",gap:x.xxs},boardTime:{fontSize:28,fontWeight:"700",fontVariant:["tabular-nums"],letterSpacing:-1,color:p.textPrimary},
    teamMark:{width:32,height:32,borderRadius:10,borderWidth:1.5,justifyContent:"center",alignItems:"center",padding:2},
    teamMarkLarge:{width:56,height:56,borderRadius:17},markText:{fontSize:10,fontWeight:"800",textAlign:"center"},markTextLarge:{fontSize:16},
    divider:{height:StyleSheet.hairlineWidth,backgroundColor:p.border},freeBadge:{paddingHorizontal:x.xs,paddingVertical:x.xxs,borderRadius:r.sm,backgroundColor:p.freeBadgeSoft},freeText:{...type.caption,color:p.freeBadge},
    formCard:{padding:x.md,gap:x.sm},formRow:{flexDirection:"row",gap:x.xxs},formCell:{flex:1,paddingVertical:x.xs,paddingHorizontal:2,borderRadius:r.sm,alignItems:"center",gap:3},formScore:{...type.callout,fontVariant:["tabular-nums"]},
    focusRow:{flexDirection:"row",alignItems:"center",gap:x.sm,padding:x.sm},
    search:{minHeight:48,flexDirection:"row",alignItems:"center",gap:x.xs,paddingLeft:x.sm,paddingRight:x.xs,backgroundColor:p.surface,borderColor:p.border,borderWidth:1,borderRadius:r.md},searchIcon:{fontSize:25,color:p.textSecondary},input:{flex:1,color:p.textPrimary,fontSize:15,minHeight:44},
    iconButton:{width:44,height:44,alignItems:"center",justifyContent:"center",borderRadius:r.md,backgroundColor:p.surfaceElevated},refresh:{fontSize:24,color:p.textPrimary,fontWeight:"500"},
    chips:{gap:x.xs,paddingVertical:2},chip:{minHeight:42,paddingHorizontal:x.sm,justifyContent:"center",borderRadius:r.pill,borderWidth:1,borderColor:p.border,backgroundColor:p.surface},
    chipActive:{backgroundColor:p.brandSoft,borderColor:p.brand},chipText:{...type.callout,color:p.textSecondary},chipTextActive:{color:p.brand,fontWeight:"700"},
    dateHeading:{...type.callout,color:p.textSecondary,marginTop:x.md,marginBottom:x.xs},matchRow:{flexDirection:"row",alignItems:"center",padding:x.sm,gap:x.sm,marginBottom:x.xs},
    matchTeams:{flex:1,gap:x.xs},rowTeam:{...type.headline,fontSize:15,color:p.textPrimary,flex:1},matchRight:{width:90,alignItems:"flex-end",gap:x.xxs,borderLeftWidth:StyleSheet.hairlineWidth,borderLeftColor:p.border,paddingLeft:x.xs},rowTime:{fontSize:18,fontWeight:"700",color:p.textPrimary,fontVariant:["tabular-nums"]},
    empty:{padding:x.xl,marginTop:x.sm},warning:{...type.caption,color:p.warning},
    teamRow:{flexDirection:"row",alignItems:"center",padding:x.sm,gap:x.xs,marginTop:x.xs},star:{fontSize:24},selected:{...type.callout,color:p.brand},
    segment:{flexDirection:"row",backgroundColor:p.surfaceElevated,borderRadius:r.md,padding:4,gap:4},segmentItem:{flex:1,minHeight:44,alignItems:"center",justifyContent:"center",borderRadius:r.sm,borderWidth:1,borderColor:"transparent"},
    languageRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",padding:x.md,minHeight:48},borderTop:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:p.border},
    settingRow:{flexDirection:"row",alignItems:"flex-start",justifyContent:"space-between",gap:x.sm},settingValue:{...type.headline,color:p.textPrimary,textAlign:"right",flexShrink:1,maxWidth:"60%"},
    primary:{minHeight:48,backgroundColor:p.brand,borderRadius:r.md,alignItems:"center",justifyContent:"center",padding:x.sm},primaryText:{...type.headline,color:p.canvas,textAlign:"center"},
    secondary:{minHeight:44,borderWidth:1,borderColor:p.border,borderRadius:r.md,alignItems:"center",justifyContent:"center",padding:x.sm},secondaryText:{...type.headline,color:p.textPrimary},
    modalBackdrop:{flex:1,backgroundColor:"rgba(0,0,0,0.55)",justifyContent:"flex-end"},sheet:{backgroundColor:p.surface,borderTopLeftRadius:r.xl,borderTopRightRadius:r.xl,maxHeight:"85%"},sheetContent:{padding:x.lg,gap:x.md},sheetHandle:{width:36,height:4,borderRadius:2,backgroundColor:p.border,alignSelf:"center"},
    tabBar:{flexDirection:"row",borderTopColor:p.border,borderTopWidth:StyleSheet.hairlineWidth,backgroundColor:p.canvas,paddingHorizontal:x.md,paddingTop:x.xs},
    tabItem:{flex:1,alignItems:"center",justifyContent:"center",minHeight:58,gap:3},tabIcon:{width:52,height:30,borderRadius:r.pill,alignItems:"center",justifyContent:"center"},tabIconActive:{backgroundColor:p.brandSoft},tabGlyph:{fontSize:23,color:p.textSecondary},tabGlyphActive:{color:p.brand},tabLabel:{...type.caption,color:p.textSecondary},pressed:{opacity:.72}
  });
}
