import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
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
import { ThemeMode } from "./src/theme/designSystem";
import { LANGUAGE_OPTIONS, LanguageCode, t } from "./src/i18n/translations";
import { LeagueKey, MatchesPayload, MatchItem, TeamInfo, TeamRecentResult } from "./src/types/match";
import { syncWidgetData } from "./src/utils/widgetSync";

const REMOTE_URL = "https://raw.githubusercontent.com/kaplanmustafa/MatchDial/main/data/matches.json";
const KEY_FAVS = "matchdial_favs_v1";
const KEY_THEME = "matchdial_theme_v1";
const KEY_LANG = "matchdial_lang_v1";
const KEY_CACHE = "matchdial_cache_v1";
const KEY_WIDGET_TEAM = "matchdial_widget_team_v1";

type Tab = "matches" | "teams" | "settings";
type Filter = "all" | "favorites" | LeagueKey;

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
  if (diffSec <= -6300) return "Maç bitti";
  if (diffSec <= 0) return "CANLI";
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

  // Cohesive app surface palette driven by light/dark + active club
  const ui = useMemo(() => {
    if (isDark) {
      return {
        bg: "#0B0E12",
        card: "#141921",
        cardElevated: "#1C232E",
        border: "rgba(255,255,255,0.08)",
        text: "#F5F7FA",
        textMuted: "rgba(245,247,250,0.62)",
        tabBar: "#10141B",
        free: "#3DD180",
      };
    }
    return {
      bg: "#F2F4F7",
      card: "#FFFFFF",
      cardElevated: "#E8ECF1",
      border: "rgba(15,23,42,0.08)",
      text: "#0F172A",
      textMuted: "#5B6678",
      tabBar: "#FFFFFF",
      free: "#108A48",
    };
  }, [isDark]);

  const loadRemote = useCallback(async () => {
    setRefreshing(true);
    setSyncError(false);
    try {
      const res = await fetch(REMOTE_URL, { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as MatchesPayload;
      if (Array.isArray(json.matches)) {
        setPayload(json);
        await AsyncStorage.setItem(KEY_CACHE, JSON.stringify(json));
      }
    } catch {
      setSyncError(true);
    } finally {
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
        if (wt && wt !== "all") setWidgetTeamId(wt);
        if (cache) {
          const parsedCache = JSON.parse(cache);
          if (parsedCache && Array.isArray(parsedCache.matches)) setPayload(parsedCache);
        }
      } catch {
        // Keep bundled seed matches
      } finally {
        setHydrated(true);
        loadRemote();
      }
    })();
  }, [loadRemote]);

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

  const sortedUpcoming = useMemo(() => {
    const cutoff = Date.now() - 120 * 60 * 1000;
    const sorted = [...payload.matches].sort((a, b) => a.kickoffUTC.localeCompare(b.kickoffUTC));
    const up = sorted.filter((m) => {
      const ms = new Date(m.kickoffUTC).getTime();
      return Number.isNaN(ms) || ms >= cutoff;
    });
    return up.length > 0 ? up : sorted;
  }, [payload]);

  const heroMatch = useMemo(() => {
    if (widgetTeamId) {
      const wt = sortedUpcoming.find(
        (m) => m.homeTeam.id === widgetTeamId || m.awayTeam.id === widgetTeamId
      );
      if (wt) return wt;
    }
    return (
      sortedUpcoming.find((m) => favorites.includes(m.homeTeam.id) || favorites.includes(m.awayTeam.id)) ??
      sortedUpcoming[0]
    );
  }, [sortedUpcoming, widgetTeamId, favorites]);

  const recentForm = useMemo(() => {
    const key = widgetTeamId ?? heroMatch?.homeTeam.id ?? null;
    return findRecentResults(payload, key);
  }, [payload, widgetTeamId, heroMatch]);

  const filteredMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedUpcoming
      .filter((m) => {
        if (heroMatch && !q && filter === "all" && m.id === heroMatch.id) return false;
        if (filter === "favorites") {
          return favorites.includes(m.homeTeam.id) || favorites.includes(m.awayTeam.id);
        }
        if (filter !== "all" && m.league !== filter) return false;
        return true;
      })
      .filter((m) => {
        if (!q) return true;
        return (
          m.homeTeam.name.toLowerCase().includes(q) ||
          m.awayTeam.name.toLowerCase().includes(q) ||
          m.channel.toLowerCase().includes(q) ||
          t(lang, `league_${m.league}`).toLowerCase().includes(q)
        );
      })
      .filter((m) => {
        // When a widget team is selected and filter is "all" and search is empty, keep user focused on their club first
        if (!q && filter === "all" && widgetTeamId) {
          return m.homeTeam.id === widgetTeamId || m.awayTeam.id === widgetTeamId;
        }
        return true;
      });
  }, [sortedUpcoming, filter, search, favorites, lang, heroMatch, widgetTeamId]);

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: widgetTeamId ? "Takımım" : t(lang, "filter_all") },
    { id: "super_cup", label: "Süper Kupa" },
    { id: "turkish_cup", label: "ZTK" },
    { id: "super_lig", label: "Süper Lig" },
    { id: "champions_league", label: "UCL" },
    { id: "europa_league", label: "UEL" },
    { id: "favorites", label: "★ Favoriler" },
  ];

  const wins = recentForm.filter((r) => r.result === "W").length;
  const draws = recentForm.filter((r) => r.result === "D").length;
  const losses = recentForm.filter((r) => r.result === "L").length;

  return (
    <View style={{ flex: 1, backgroundColor: ui.bg }}>
      <SafeAreaProvider>
        <SafeAreaView style={[styles.safe, { backgroundColor: ui.bg }]} edges={["top", "left", "right"]}>
          <StatusBar style={isDark ? "light" : "dark"} />

          {/* Clean Top Bar */}
          <View style={styles.topBar}>
            <View>
              <Text style={[styles.brandTitle, { color: ui.text }]}>
                {selectedWidgetTeamName ?? "MatchDial"}
              </Text>
              <Text style={[styles.brandSub, { color: ui.textMuted }]}>
                {selectedWidgetTeamName ? `MatchDial • ${payload.season}` : `${payload.matches.length} maç • ${payload.season}`}
              </Text>
            </View>
            <Pressable
              onPress={loadRemote}
              style={[styles.refreshBtn, { backgroundColor: ui.card, borderColor: ui.border }]}
              hitSlop={8}
            >
              <Text style={{ color: ui.text, fontSize: 16, fontWeight: "700" }}>
                {refreshing ? "…" : "↻"}
              </Text>
            </Pressable>
          </View>

          {tab === "matches" && (
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadRemote} tintColor={club.accentBg} />}
            >
              {/* Two-Tone Club Hero Card matching IMG_4110/4111/4112 */}
              {heroMatch && !search && (
                <Pressable onPress={() => setSelectedMatch(heroMatch)} style={styles.heroOuter}>
                  <View style={[styles.heroTop, { backgroundColor: club.accentBg }]}>
                    <View style={styles.heroRow}>
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={[styles.heroLeague, { color: club.accentMuted }]} numberOfLines={1}>
                          {t(lang, `league_${heroMatch.league}`)}
                          {heroMatch.matchday ? ` • ${heroMatch.matchday}` : ""}
                        </Text>
                        <Text style={[styles.heroTeam, { color: club.accentText }]} numberOfLines={1}>
                          {heroMatch.homeTeam.name}
                        </Text>
                        <Text style={[styles.heroTeam, { color: club.accentText }]} numberOfLines={1}>
                          {heroMatch.awayTeam.name}
                        </Text>
                      </View>
                      <View style={{ alignItems: "flex-end" }}>
                        <Text style={[styles.heroChannel, { color: club.accentText }]}>
                          {shortChannel(heroMatch.channel)}
                        </Text>
                        <Text style={[styles.heroDate, { color: club.accentMuted }]}>
                          {formatDateTR(heroMatch.kickoffUTC)}
                        </Text>
                        <Text style={[styles.heroTime, { color: club.accentText }]}>
                          {formatTimeTR(heroMatch.kickoffUTC)}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.heroBottomMeta}>
                      <Text style={[styles.heroCountdown, { color: club.accentText }]}>
                        {countdownLabel(heroMatch.kickoffUTC, heroMatch.status, heroMatch.displayClock)}
                      </Text>
                      {heroMatch.stadium && (
                        <Text style={[styles.heroStadium, { color: club.accentMuted }]} numberOfLines={1}>
                          {heroMatch.stadium}
                        </Text>
                      )}
                    </View>
                  </View>

                  {/* Bottom dark panel with REAL recent results */}
                  <View style={[styles.heroBottom, { backgroundColor: club.darkBg }]}>
                    {recentForm.length > 0 ? (
                      <>
                        <View style={styles.formHeaderRow}>
                          <Text style={[styles.formLabel, { color: club.darkMuted }]}>
                            Son {recentForm.length} maç
                          </Text>
                          <View style={styles.formPillsRow}>
                            {recentForm.map((r) => {
                              const isWin = r.result === "W";
                              return (
                                <View
                                  key={r.id}
                                  style={[
                                    styles.formPill,
                                    {
                                      backgroundColor: isWin ? club.accentBg : "transparent",
                                      borderColor: isWin ? club.accentBg : club.pillBorder,
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.formPillText,
                                      { color: isWin ? club.accentText : club.darkText },
                                    ]}
                                  >
                                    {r.teamScore}–{r.opponentScore}
                                  </Text>
                                </View>
                              );
                            })}
                          </View>
                        </View>
                        <Text style={[styles.recordText, { color: club.darkMuted }]}>
                          {wins} galibiyet, {draws} beraberlik, {losses} mağlubiyet
                        </Text>
                        <View style={styles.recordTrack}>
                          {wins > 0 && (
                            <View style={{ flex: wins, backgroundColor: club.accentBg, borderRadius: 3 }} />
                          )}
                          {draws > 0 && (
                            <View style={{ flex: draws, backgroundColor: "rgba(255,255,255,0.45)", borderRadius: 3 }} />
                          )}
                          {losses > 0 && (
                            <View style={{ flex: losses, backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 3 }} />
                          )}
                        </View>
                      </>
                    ) : (
                      <View style={styles.rowBetween}>
                        <Text style={[styles.formLabel, { color: club.darkMuted }]}>
                          Widget takımı seçili değil
                        </Text>
                        <Pressable onPress={() => setTab("teams")}>
                          <Text style={[styles.formLabel, { color: club.accentBg, fontWeight: "700" }]}>
                            Takım seç ›
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                </Pressable>
              )}

              {/* Search input */}
              <View style={[styles.searchBox, { backgroundColor: ui.card, borderColor: ui.border }]}>
                <Text style={{ color: ui.textMuted, fontSize: 15, marginRight: 8 }}>⌕</Text>
                <TextInput
                  placeholder="Takım, lig veya kanal ara…"
                  placeholderTextColor={ui.textMuted}
                  value={search}
                  onChangeText={setSearch}
                  style={[styles.searchInput, { color: ui.text }]}
                />
                {search.length > 0 && (
                  <Pressable onPress={() => setSearch("")} hitSlop={8}>
                    <Text style={{ color: ui.textMuted, fontSize: 14, fontWeight: "700" }}>✕</Text>
                  </Pressable>
                )}
              </View>

              {/* Filter Chips */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {filters.map((f) => {
                  const active = filter === f.id;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => setFilter(f.id)}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: active ? club.accentBg : ui.card,
                          borderColor: active ? club.accentBg : ui.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          { color: active ? club.accentText : ui.text },
                        ]}
                      >
                        {f.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {syncError && (
                <Text style={{ color: ui.textMuted, fontSize: 12, marginHorizontal: 4 }}>
                  Çevrimdışı görünüm — son kaydedilen fikstür gösteriliyor.
                </Text>
              )}

              {/* Fixture List */}
              <View style={[styles.fixtureCard, { backgroundColor: ui.card, borderColor: ui.border }]}>
                <View style={[styles.rowBetween, { paddingHorizontal: 16, paddingVertical: 12 }]}>
                  <Text style={[styles.sectionTitle, { color: ui.text }]}>Fikstür</Text>
                  <Text style={{ color: ui.textMuted, fontSize: 12, fontWeight: "600" }}>
                    {filteredMatches.length} maç
                  </Text>
                </View>

                {filteredMatches.length === 0 ? (
                  <View style={{ padding: 24, alignItems: "center" }}>
                    <Text style={{ color: ui.textMuted, fontSize: 14 }}>
                      Bu filtrede eşleşen maç bulunamadı.
                    </Text>
                  </View>
                ) : (
                  filteredMatches.map((m, idx) => {
                    const meta = opponentMeta(
                      m,
                      filter === "all" && !search ? widgetTeamId : null,
                      lang
                    );
                    const isLast = idx === filteredMatches.length - 1;
                    return (
                      <Pressable
                        key={m.id}
                        onPress={() => setSelectedMatch(m)}
                        style={[
                          styles.fixtureRow,
                          !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ui.border },
                        ]}
                      >
                        <View style={{ flex: 1, paddingRight: 10 }}>
                          <Text style={[styles.fixtureTeam, { color: ui.text }]} numberOfLines={1}>
                            {meta.title}
                          </Text>
                          <View style={[styles.row, { gap: 5, marginTop: 2 }]}>
                            {m.isFreeToAir && (
                              <View style={[styles.freeDot, { backgroundColor: ui.free }]} />
                            )}
                            <Text style={[styles.fixtureMeta, { color: ui.textMuted }]} numberOfLines={1}>
                              {meta.subtitle}
                            </Text>
                          </View>
                        </View>
                        <View style={{ alignItems: "flex-end" }}>
                          <Text style={[styles.fixtureDate, { color: ui.text }]}>
                            {formatDateTR(m.kickoffUTC)}
                          </Text>
                          <Text style={[styles.fixtureTime, { color: ui.textMuted }]}>
                            {formatTimeTR(m.kickoffUTC)}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </View>
            </ScrollView>
          )}

          {tab === "teams" && (
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {/* Active Widget Team Preview */}
              <View style={[styles.clubBanner, { backgroundColor: club.darkBg }]}>
                <View style={[styles.clubBannerStrip, { backgroundColor: club.accentBg }]} />
                <View style={{ flex: 1, padding: 16 }}>
                  <Text style={{ color: club.accentBg, fontSize: 11, fontWeight: "800", letterSpacing: 0.6 }}>
                    SEÇİLİ WİDGET & TEMA TAKIMI
                  </Text>
                  <Text style={{ color: "#FFFFFF", fontSize: 22, fontWeight: "800", marginTop: 2 }}>
                    {selectedWidgetTeamName ?? "Tümü / Favoriler"}
                  </Text>
                  <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 12, marginTop: 4 }}>
                    Aşağıdan bir kulüp seçtiğinde hem uygulama hem ana ekran widget'ı o kulübün rengi ve fikstürünü gösterir.
                  </Text>
                </View>
                {widgetTeamId && (
                  <Pressable
                    onPress={() => selectWidgetTeam(null)}
                    style={[styles.resetPill, { borderColor: "rgba(255,255,255,0.35)" }]}
                  >
                    <Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "700" }}>Sıfırla</Text>
                  </Pressable>
                )}
              </View>

              <View style={[styles.fixtureCard, { backgroundColor: ui.card, borderColor: ui.border }]}>
                {allTeams.map((team, idx) => {
                  const isWT = widgetTeamId === team.id;
                  const isFav = favorites.includes(team.id);
                  const pal = getClubPalette(team.id);
                  const isLast = idx === allTeams.length - 1;
                  return (
                    <Pressable
                      key={team.id}
                      onPress={() => selectWidgetTeam(isWT ? null : team.id)}
                      style={[
                        styles.teamRow,
                        !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ui.border },
                        isWT && { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.04)" },
                      ]}
                    >
                      <View style={styles.swatchPair}>
                        <View style={[styles.swatchDot, { backgroundColor: pal.accentBg }]} />
                        <View style={[styles.swatchDot, { backgroundColor: pal.darkBg, marginLeft: -8 }]} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.fixtureTeam, { color: ui.text }]} numberOfLines={1}>
                          {team.name}
                        </Text>
                        <Text style={[styles.fixtureMeta, { color: ui.textMuted }]}>
                          {team.shortName} • {team.country}
                        </Text>
                      </View>
                      <View style={[styles.row, { gap: 10 }]}>
                        <View
                          style={[
                            styles.selectBadge,
                            {
                              backgroundColor: isWT ? pal.accentBg : ui.cardElevated,
                              borderColor: isWT ? pal.accentBg : ui.border,
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: "800", color: isWT ? pal.accentText : ui.text }}>
                            {isWT ? "Seçili ✓" : "Seç"}
                          </Text>
                        </View>
                        <Pressable onPress={() => toggleFavorite(team.id)} hitSlop={10}>
                          <Text style={{ fontSize: 20, color: isFav ? "#F5B800" : ui.textMuted }}>
                            {isFav ? "★" : "☆"}
                          </Text>
                        </Pressable>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          )}

          {tab === "settings" && (
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              <Text style={[styles.groupHeader, { color: ui.textMuted }]}>GÖRÜNÜM</Text>
              <View style={[styles.fixtureCard, { backgroundColor: ui.card, borderColor: ui.border, padding: 12 }]}>
                <View style={styles.segmentRow}>
                  {(["system", "light", "dark"] as ThemeMode[]).map((m) => {
                    const active = themeMode === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => changeTheme(m)}
                        style={[
                          styles.segment,
                          { backgroundColor: active ? club.accentBg : ui.cardElevated },
                        ]}
                      >
                        <Text style={{ fontSize: 13, fontWeight: "700", color: active ? club.accentText : ui.text }}>
                          {t(lang, `theme_${m}`)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <Text style={[styles.groupHeader, { color: ui.textMuted }]}>DİL</Text>
              <View style={[styles.fixtureCard, { backgroundColor: ui.card, borderColor: ui.border, padding: 12 }]}>
                <View style={styles.langWrap}>
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const active = lang === opt.code;
                    return (
                      <Pressable
                        key={opt.code}
                        onPress={() => changeLang(opt.code)}
                        style={[
                          styles.filterChip,
                          {
                            backgroundColor: active ? club.accentBg : ui.cardElevated,
                            borderColor: active ? club.accentBg : ui.border,
                          },
                        ]}
                      >
                        <Text style={[styles.filterChipText, { color: active ? club.accentText : ui.text }]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <Text style={[styles.groupHeader, { color: ui.textMuted }]}>VERİ</Text>
              <View style={[styles.fixtureCard, { backgroundColor: ui.card, borderColor: ui.border, padding: 14, gap: 10 }]}>
                <View style={styles.rowBetween}>
                  <Text style={{ color: ui.textMuted, fontSize: 13 }}>Toplam maç</Text>
                  <Text style={{ color: ui.text, fontSize: 13, fontWeight: "700" }}>{payload.matches.length}</Text>
                </View>
                <View style={styles.rowBetween}>
                  <Text style={{ color: ui.textMuted, fontSize: 13 }}>Son güncelleme</Text>
                  <Text style={{ color: ui.text, fontSize: 13, fontWeight: "700" }}>
                    {formatDateTR(payload.updatedAt)} {formatTimeTR(payload.updatedAt)}
                  </Text>
                </View>
                <Pressable
                  onPress={loadRemote}
                  style={[styles.primaryBtn, { backgroundColor: club.accentBg }]}
                >
                  <Text style={{ color: club.accentText, fontSize: 15, fontWeight: "800" }}>
                    {refreshing ? "Güncelleniyor…" : "Fikstürü Şimdi Yenile"}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          )}

          {/* Match Detail Modal */}
          <Modal visible={Boolean(selectedMatch)} transparent animationType="fade" onRequestClose={() => setSelectedMatch(null)}>
            <Pressable style={styles.modalBackdrop} onPress={() => setSelectedMatch(null)}>
              {selectedMatch && (
                <Pressable style={[styles.modalCard, { backgroundColor: ui.card }]} onPress={() => {}}>
                  <View style={[styles.modalTop, { backgroundColor: club.accentBg }]}>
                    <Text style={{ color: club.accentMuted, fontSize: 12, fontWeight: "700" }}>
                      {t(lang, `league_${selectedMatch.league}`)}
                      {selectedMatch.matchday ? ` • ${selectedMatch.matchday}` : ""}
                    </Text>
                    <Text style={{ color: club.accentText, fontSize: 22, fontWeight: "900", marginTop: 6 }}>
                      {selectedMatch.homeTeam.name}
                    </Text>
                    <Text style={{ color: club.accentText, fontSize: 22, fontWeight: "900" }}>
                      {selectedMatch.awayTeam.name}
                    </Text>
                  </View>
                  <View style={{ padding: 18, gap: 12 }}>
                    <View style={styles.rowBetween}>
                      <Text style={{ color: ui.textMuted, fontSize: 13 }}>Tarih / Saat</Text>
                      <Text style={{ color: ui.text, fontSize: 14, fontWeight: "700" }}>
                        {formatDateTR(selectedMatch.kickoffUTC)} • {formatTimeTR(selectedMatch.kickoffUTC)}
                      </Text>
                    </View>
                    <View style={styles.rowBetween}>
                      <Text style={{ color: ui.textMuted, fontSize: 13 }}>Yayın Kanalı</Text>
                      <View style={[styles.row, { gap: 6 }]}>
                        {selectedMatch.isFreeToAir && (
                          <View style={[styles.freeDot, { backgroundColor: ui.free }]} />
                        )}
                        <Text style={{ color: ui.text, fontSize: 14, fontWeight: "700" }}>
                          {selectedMatch.channel}
                          {selectedMatch.isFreeToAir ? " (Şifresiz)" : ""}
                        </Text>
                      </View>
                    </View>
                    {selectedMatch.stadium && (
                      <View style={styles.rowBetween}>
                        <Text style={{ color: ui.textMuted, fontSize: 13 }}>Stadyum</Text>
                        <Text style={{ color: ui.text, fontSize: 13, fontWeight: "600", maxWidth: "62%", textAlign: "right" }}>
                          {selectedMatch.stadium}
                        </Text>
                      </View>
                    )}
                    <Pressable
                      onPress={() => setSelectedMatch(null)}
                      style={[styles.primaryBtn, { backgroundColor: club.darkBg, marginTop: 6 }]}
                    >
                      <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "700" }}>Kapat</Text>
                    </Pressable>
                  </View>
                </Pressable>
              )}
            </Pressable>
          </Modal>

          {/* Clean Bottom Tab Bar */}
          <View style={[styles.tabBar, { backgroundColor: ui.tabBar, borderTopColor: ui.border }]}>
            {(
              [
                { id: "matches", label: "Maçlar", icon: "◷" },
                { id: "teams", label: "Takımlar", icon: "◈" },
                { id: "settings", label: "Ayarlar", icon: "⚙" },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <Pressable key={item.id} onPress={() => setTab(item.id)} style={styles.tabItem}>
                  <Text style={{ fontSize: 18, color: active ? club.accentBg : ui.textMuted }}>
                    {item.icon}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: active ? "800" : "600",
                      color: active ? ui.text : ui.textMuted,
                      marginTop: 2,
                    }}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </View>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <MatchDialApp />
    </AppErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 10,
  },
  brandTitle: { fontSize: 26, fontWeight: "900", letterSpacing: -0.6 },
  brandSub: { fontSize: 12, fontWeight: "600", marginTop: 1 },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 28,
    gap: 12,
  },
  row: { flexDirection: "row", alignItems: "center" },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },

  // Hero card (mirrors widget IMG_4110/4111/4112)
  heroOuter: {
    borderRadius: 24,
    overflow: "hidden",
  },
  heroTop: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 14,
  },
  heroRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  heroLeague: { fontSize: 12.5, fontWeight: "700", marginBottom: 4 },
  heroTeam: { fontSize: 22, fontWeight: "900", letterSpacing: -0.4, lineHeight: 26 },
  heroChannel: { fontSize: 13, fontWeight: "800" },
  heroDate: { fontSize: 12, fontWeight: "600", marginTop: 2 },
  heroTime: { fontSize: 32, fontWeight: "900", letterSpacing: -0.8, fontVariant: ["tabular-nums"] },
  heroBottomMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    gap: 10,
  },
  heroCountdown: { fontSize: 13, fontWeight: "800" },
  heroStadium: { fontSize: 11.5, fontWeight: "600", flex: 1, textAlign: "right" },
  heroBottom: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 8,
  },
  formHeaderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  formLabel: { fontSize: 12, fontWeight: "600" },
  formPillsRow: { flexDirection: "row", gap: 6 },
  formPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: 1.2,
  },
  formPillText: { fontSize: 11.5, fontWeight: "800", fontVariant: ["tabular-nums"] },
  recordText: { fontSize: 11.5, fontWeight: "500" },
  recordTrack: {
    flexDirection: "row",
    height: 5,
    gap: 3,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 3,
    overflow: "hidden",
  },

  // Search & chips
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontSize: 14, fontWeight: "500" },
  chipRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  filterChipText: { fontSize: 12.5, fontWeight: "700" },

  // Grouped Fixture List
  fixtureCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
  },
  sectionTitle: { fontSize: 16, fontWeight: "800" },
  fixtureRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  fixtureTeam: { fontSize: 15, fontWeight: "700" },
  fixtureMeta: { fontSize: 12, fontWeight: "500" },
  fixtureDate: { fontSize: 12.5, fontWeight: "700" },
  fixtureTime: { fontSize: 12.5, fontWeight: "600", fontVariant: ["tabular-nums"], marginTop: 2 },
  freeDot: { width: 6, height: 6, borderRadius: 3 },

  // Teams tab
  clubBanner: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 22,
    overflow: "hidden",
    paddingRight: 14,
  },
  clubBannerStrip: { width: 8, alignSelf: "stretch" },
  resetPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  teamRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  swatchPair: { flexDirection: "row", alignItems: "center" },
  swatchDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.22)",
  },
  selectBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },

  // Settings
  groupHeader: {
    fontSize: 11.5,
    fontWeight: "800",
    letterSpacing: 0.7,
    marginTop: 6,
    marginLeft: 6,
  },
  segmentRow: { flexDirection: "row", gap: 8 },
  segment: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 12,
  },
  langWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  primaryBtn: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    paddingVertical: 13,
  },

  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.62)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: { borderRadius: 24, overflow: "hidden" },
  modalTop: { padding: 20 },

  // Tab bar
  tabBar: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    paddingBottom: 20,
  },
  tabItem: { flex: 1, alignItems: "center", justifyContent: "center" },
});
