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
import { DS, ThemeMode } from "./src/theme/designSystem";
import { LANGUAGE_OPTIONS, LanguageCode, t } from "./src/i18n/translations";
import { LeagueKey, MatchesPayload, MatchItem, TeamInfo } from "./src/types/match";
import { syncWidgetData } from "./src/utils/widgetSync";

const REMOTE_URL = "https://raw.githubusercontent.com/kaplanmustafa/MatchDial/main/data/matches.json";
const KEY_FAVS = "matchdial_favs_v1";
const KEY_THEME = "matchdial_theme_v1";
const KEY_LANG = "matchdial_lang_v1";
const KEY_CACHE = "matchdial_cache_v1";
const KEY_WIDGET_TEAM = "matchdial_widget_team_v1";

type Tab = "matches" | "teams" | "settings";
type Filter = "all" | "favorites" | LeagueKey;

const MONTHS_TR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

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
          <Text style={{ color: "#A1B0BF", fontSize: 11, marginTop: 12 }} numberOfLines={10}>
            {this.state.error.stack ?? ""}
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

function formatIstanbul(iso: string, lang: LanguageCode): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(lang, {
      timeZone: "Europe/Istanbul",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    const tr = new Date(d.getTime() + 3 * 60 * 60 * 1000);
    const dd = tr.getUTCDate();
    const mon = MONTHS_TR[tr.getUTCMonth()] ?? "";
    const hh = String(tr.getUTCHours()).padStart(2, "0");
    const mm = String(tr.getUTCMinutes()).padStart(2, "0");
    return `${dd} ${mon} ${hh}:${mm}`;
  }
}

function formatTimeOnly(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      timeZone: "Europe/Istanbul",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    const tr = new Date(d.getTime() + 3 * 60 * 60 * 1000);
    return `${String(tr.getUTCHours()).padStart(2, "0")}:${String(tr.getUTCMinutes()).padStart(2, "0")}`;
  }
}

function formatDateOnly(iso: string, lang: LanguageCode): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(lang, {
      timeZone: "Europe/Istanbul",
      day: "numeric",
      month: "short",
    }).format(d);
  } catch {
    const tr = new Date(d.getTime() + 3 * 60 * 60 * 1000);
    return `${tr.getUTCDate()} ${MONTHS_TR[tr.getUTCMonth()] ?? ""}`;
  }
}

function countdown(iso: string, lang: LanguageCode): string {
  const diffSec = Math.floor((new Date(iso).getTime() - Date.now()) / 1000);
  if (diffSec <= -6300) return t(lang, "finished");
  if (diffSec <= 0) return t(lang, "live");
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.max(1, Math.floor((diffSec % 3600) / 60));
  if (lang === "tr") {
    if (days > 0) return `${days}g ${hours}s`;
    if (hours > 0) return `${hours}s ${mins}d`;
    return `${mins}d`;
  }
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function teamInitial(team: TeamInfo): string {
  return (team.shortName || team.name.slice(0, 3)).toUpperCase().slice(0, 3);
}

function TeamBadge({
  code,
  accent,
  size = 36,
  onDark = false,
}: {
  code: string;
  accent: string;
  size?: number;
  onDark?: boolean;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: onDark ? "rgba(255,255,255,0.16)" : `${accent}20`,
        borderWidth: 1,
        borderColor: onDark ? "rgba(255,255,255,0.28)" : `${accent}55`,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        style={{
          color: onDark ? "#FFFFFF" : accent,
          fontSize: Math.round(size * 0.3),
          fontWeight: "800",
          letterSpacing: 0.3,
        }}
        numberOfLines={1}
      >
        {code}
      </Text>
    </View>
  );
}

function MatchDialApp() {
  const systemScheme = useColorScheme();
  const [tab, setTab] = useState<Tab>("matches");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [payload, setPayload] = useState<MatchesPayload>(seedMatches as MatchesPayload);
  const [favorites, setFavorites] = useState<string[]>(["galatasaray", "fenerbahce", "besiktas"]);
  const [themeMode, setThemeMode] = useState<ThemeMode>("system");
  const [lang, setLang] = useState<LanguageCode>(detectDeviceLanguage());
  const [refreshing, setRefreshing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<MatchItem | null>(null);
  const [widgetTeamId, setWidgetTeamId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const isDark = themeMode === "system" ? systemScheme === "dark" : themeMode === "dark";
  const c = isDark ? DS.palettes.dark : DS.palettes.light;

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
        if (wt && wt !== "all") setWidgetTeamId(wt);
        if (f) {
          const parsedFavs = JSON.parse(f);
          if (Array.isArray(parsedFavs)) setFavorites(parsedFavs);
        }
        if (th === "system" || th === "light" || th === "dark") setThemeMode(th);
        if (l && LANGUAGE_OPTIONS.some((o) => o.code === l)) setLang(l as LanguageCode);
        if (cache) {
          const parsedCache = JSON.parse(cache);
          if (parsedCache && Array.isArray(parsedCache.matches)) setPayload(parsedCache);
        }
      } catch {
        // Keep bundled seed matches if local storage fails or is corrupted.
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

  const selectWidgetTeam = async (id: string | null) => {
    setWidgetTeamId(id);
    await AsyncStorage.setItem(KEY_WIDGET_TEAM, id ?? "all");
  };

  const toggleFavorite = async (id: string) => {
    const next = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id];
    setFavorites(next);
    await AsyncStorage.setItem(KEY_FAVS, JSON.stringify(next));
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

  const filteredMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...payload.matches]
      .sort((a, b) => a.kickoffUTC.localeCompare(b.kickoffUTC))
      .filter((m) => {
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
      });
  }, [payload, filter, search, favorites, lang]);

  const heroMatch = useMemo(() => {
    const sorted = [...payload.matches].sort((a, b) => a.kickoffUTC.localeCompare(b.kickoffUTC));
    if (widgetTeamId) {
      const wt = sorted.find((m) => m.homeTeam.id === widgetTeamId || m.awayTeam.id === widgetTeamId);
      if (wt) return wt;
    }
    return sorted.find((m) => favorites.includes(m.homeTeam.id) || favorites.includes(m.awayTeam.id)) ?? sorted[0];
  }, [payload, favorites, widgetTeamId]);

  const filters: { id: Filter; label: string; color?: string }[] = [
    { id: "all", label: t(lang, "filter_all") },
    { id: "favorites", label: `★ ${t(lang, "filter_favorites")}` },
    { id: "super_lig", label: t(lang, "league_super_lig"), color: DS.leagueAccent.super_lig },
    { id: "champions_league", label: t(lang, "league_champions_league"), color: DS.leagueAccent.champions_league },
    { id: "europa_league", label: t(lang, "league_europa_league"), color: DS.leagueAccent.europa_league },
    { id: "conference_league", label: t(lang, "league_conference_league"), color: DS.leagueAccent.conference_league },
    { id: "turkish_cup", label: t(lang, "league_turkish_cup"), color: DS.leagueAccent.turkish_cup },
    { id: "super_cup", label: t(lang, "league_super_cup"), color: DS.leagueAccent.super_cup },
  ];

  const heroAccent = heroMatch ? DS.leagueAccent[heroMatch.league] : c.brand;

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <SafeAreaProvider>
        <SafeAreaView style={[styles.safe, { backgroundColor: c.canvas }]} edges={["top", "left", "right", "bottom"]}>
          <StatusBar style={isDark ? "light" : "dark"} />

          <View style={styles.header}>
            <View style={styles.brandRow}>
              <View style={[styles.liveDot, { backgroundColor: c.brand }]} />
              <Text style={[DS.typography.display, { color: c.textPrimary, letterSpacing: -0.5 }]}>
                MatchDial
              </Text>
            </View>
            <View style={[styles.seasonPill, { backgroundColor: c.surfaceElevated, borderColor: c.border }]}>
              <Text style={[DS.typography.micro, { color: c.textSecondary }]}>{payload.season}</Text>
            </View>
          </View>

          {tab === "matches" && (
            <ScrollView
              contentContainerStyle={styles.scroll}
              showsVerticalScrollIndicator={false}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadRemote} tintColor={c.brand} />}
            >
              <View style={[styles.searchWrap, { backgroundColor: c.surface, borderColor: c.border }]}>
                <Text style={{ color: c.textSecondary, fontSize: 14, marginRight: 6 }}>⌕</Text>
                <TextInput
                  placeholder={t(lang, "search_matches")}
                  placeholderTextColor={c.textSecondary}
                  value={search}
                  onChangeText={setSearch}
                  style={[styles.searchInput, { color: c.textPrimary }]}
                />
                {search.length > 0 && (
                  <Pressable onPress={() => setSearch("")} hitSlop={8}>
                    <Text style={{ color: c.textSecondary, fontSize: 14, fontWeight: "700" }}>✕</Text>
                  </Pressable>
                )}
              </View>

              {syncError && (
                <View style={[styles.banner, { backgroundColor: c.surfaceElevated, borderColor: c.border }]}>
                  <Text style={[DS.typography.caption, { color: c.textSecondary }]}>{t(lang, "sync_error")}</Text>
                </View>
              )}

              {heroMatch && !search && (filter === "all" || filter === "favorites") && (
                <Pressable
                  onPress={() => setSelectedMatch(heroMatch)}
                  style={[
                    styles.hero,
                    {
                      backgroundColor: isDark ? "#131C24" : "#121C26",
                      borderColor: `${heroAccent}66`,
                    },
                  ]}
                >
                  <View style={[styles.heroAccentStrip, { backgroundColor: heroAccent }]} />

                  <View style={styles.rowBetween}>
                    <View style={styles.row}>
                      <View style={[styles.dot, { backgroundColor: heroAccent }]} />
                      <Text style={styles.heroMeta}>{t(lang, `league_${heroMatch.league}`)}</Text>
                    </View>
                    <View style={[styles.heroCountdownPill, { backgroundColor: `${heroAccent}30`, borderColor: `${heroAccent}66` }]}>
                      <Text style={styles.heroCountdownText}>{countdown(heroMatch.kickoffUTC, lang)}</Text>
                    </View>
                  </View>

                  <View style={styles.heroTeams}>
                    <View style={styles.heroTeamCol}>
                      <TeamBadge code={teamInitial(heroMatch.homeTeam)} accent={heroAccent} size={46} onDark />
                      <Text style={styles.heroCode}>{heroMatch.homeTeam.shortName}</Text>
                      <Text style={styles.heroName} numberOfLines={1}>{heroMatch.homeTeam.name}</Text>
                    </View>

                    <View style={styles.heroCenterCol}>
                      <Text style={styles.heroTime}>{formatTimeOnly(heroMatch.kickoffUTC)}</Text>
                      <Text style={styles.heroDate}>{formatDateOnly(heroMatch.kickoffUTC, lang)}</Text>
                      <Text style={styles.heroVs}>VS</Text>
                    </View>

                    <View style={styles.heroTeamCol}>
                      <TeamBadge code={teamInitial(heroMatch.awayTeam)} accent={heroAccent} size={46} onDark />
                      <Text style={styles.heroCode}>{heroMatch.awayTeam.shortName}</Text>
                      <Text style={styles.heroName} numberOfLines={1}>{heroMatch.awayTeam.name}</Text>
                    </View>
                  </View>

                  <View style={[styles.rowBetween, styles.heroFooter]}>
                    <Text style={styles.heroStadium} numberOfLines={1}>
                      {heroMatch.stadium ?? formatIstanbul(heroMatch.kickoffUTC, lang)}
                    </Text>
                    <View
                      style={[
                        styles.heroChannelPill,
                        {
                          backgroundColor: heroMatch.isFreeToAir
                            ? "rgba(41, 194, 130, 0.25)"
                            : "rgba(255,255,255,0.14)",
                          borderColor: heroMatch.isFreeToAir
                            ? "rgba(61, 209, 128, 0.5)"
                            : "rgba(255,255,255,0.22)",
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.dotSmall,
                          { backgroundColor: heroMatch.isFreeToAir ? "#3DD180" : "#CBD5E1" },
                        ]}
                      />
                      <Text
                        style={[
                          styles.heroChannelText,
                          { color: heroMatch.isFreeToAir ? "#7AF0AE" : "#FFFFFF" },
                        ]}
                      >
                        {heroMatch.channel}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              )}

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {filters.map((f) => {
                  const active = f.id === filter;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => setFilter(f.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? c.brand : c.surface,
                          borderColor: active ? c.brand : c.border,
                        },
                      ]}
                    >
                      <View style={styles.row}>
                        {!active && f.color && <View style={[styles.dotSmall, { backgroundColor: f.color }]} />}
                        <Text style={[DS.typography.callout, { color: active ? "#FFF" : c.textPrimary }]}>
                          {f.label}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {filteredMatches.length === 0 ? (
                <View style={[styles.emptyBox, { backgroundColor: c.surface, borderColor: c.border }]}>
                  <Text style={[DS.typography.body, { color: c.textSecondary, textAlign: "center" }]}>
                    {t(lang, "empty_matches")}
                  </Text>
                </View>
              ) : (
                filteredMatches.map((m) => {
                  const accent = DS.leagueAccent[m.league];
                  const fav = favorites.includes(m.homeTeam.id) || favorites.includes(m.awayTeam.id);
                  return (
                    <Pressable
                      key={m.id}
                      onPress={() => setSelectedMatch(m)}
                      style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, overflow: "hidden" }]}
                    >
                      <View style={[styles.cardAccentBar, { backgroundColor: accent }]} />

                      <View style={styles.rowBetween}>
                        <View style={styles.row}>
                          <Text style={[DS.typography.micro, { color: accent, letterSpacing: 0.3 }]}>
                            {t(lang, `league_${m.league}`)}
                          </Text>
                          {fav && <Text style={{ fontSize: 11, color: c.warning }}>★</Text>}
                        </View>
                        <Text style={[DS.typography.caption, { color: c.textSecondary, fontVariant: ["tabular-nums"] }]}>
                          {formatIstanbul(m.kickoffUTC, lang)}
                        </Text>
                      </View>

                      <View style={[styles.rowBetween, { marginTop: 10 }]}>
                        <View style={[styles.row, { flex: 1, gap: 8 }]}>
                          <View style={styles.badgePair}>
                            <TeamBadge code={teamInitial(m.homeTeam)} accent={accent} size={30} />
                            <View style={{ marginLeft: -6 }}>
                              <TeamBadge code={teamInitial(m.awayTeam)} accent={accent} size={30} />
                            </View>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[DS.typography.headline, { color: c.textPrimary }]} numberOfLines={1}>
                              {m.homeTeam.name}
                            </Text>
                            <Text style={[DS.typography.callout, { color: c.textSecondary }]} numberOfLines={1}>
                              {m.awayTeam.name}
                            </Text>
                          </View>
                        </View>

                        <View
                          style={[
                            styles.channelPill,
                            {
                              backgroundColor: m.isFreeToAir ? c.freeBadgeSoft : c.surfaceElevated,
                              borderColor: m.isFreeToAir ? `${c.freeBadge}44` : c.border,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.dotSmall,
                              { backgroundColor: m.isFreeToAir ? c.freeBadge : c.textSecondary },
                            ]}
                          />
                          <Text style={[DS.typography.micro, { color: m.isFreeToAir ? c.freeBadge : c.textPrimary }]}>
                            {m.channel}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          )}

          {tab === "teams" && (
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
              <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.brand, marginBottom: 8 }]}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={[DS.typography.micro, { color: c.brand, letterSpacing: 0.4 }]}>
                      WİDGET TAKIMI
                    </Text>
                    <Text style={[DS.typography.headline, { color: c.textPrimary, marginTop: 2 }]}>
                      {selectedWidgetTeamName ?? "Tümü / Favoriler"}
                    </Text>
                    <Text style={[DS.typography.caption, { color: c.textSecondary, marginTop: 2 }]}>
                      Ana ekran widget'ı burada seçtiğin takımın rengi ve fikstürünü gösterir.
                    </Text>
                  </View>
                  {widgetTeamId && (
                    <Pressable
                      onPress={() => selectWidgetTeam(null)}
                      style={[
                        styles.chip,
                        { backgroundColor: c.surfaceElevated, borderColor: c.border },
                      ]}
                    >
                      <Text style={[DS.typography.caption, { color: c.textPrimary }]}>Sıfırla</Text>
                    </Pressable>
                  )}
                </View>
              </View>

              <Text style={[DS.typography.body, { color: c.textSecondary, marginBottom: 4 }]}>
                {t(lang, "teams_hint")} ({favorites.length} {t(lang, "selected_count")})
              </Text>
              {allTeams.map((team) => {
                const selected = favorites.includes(team.id);
                const isWidgetTeam = widgetTeamId === team.id;
                return (
                  <View
                    key={team.id}
                    style={[
                      styles.card,
                      styles.rowBetween,
                      {
                        backgroundColor: c.surface,
                        borderColor: isWidgetTeam ? c.brand : selected ? `${c.warning}88` : c.border,
                      },
                    ]}
                  >
                    <Pressable
                      onPress={() => toggleFavorite(team.id)}
                      style={[styles.row, { flex: 1, gap: 10 }]}
                    >
                      <TeamBadge code={teamInitial(team)} accent={isWidgetTeam ? c.brand : selected ? c.warning : c.textSecondary} size={36} />
                      <View style={{ flex: 1 }}>
                        <Text style={[DS.typography.headline, { color: c.textPrimary }]} numberOfLines={1}>
                          {team.name}
                        </Text>
                        <Text style={[DS.typography.caption, { color: c.textSecondary }]}>
                          {team.shortName} • {team.country}
                        </Text>
                      </View>
                    </Pressable>
                    <View style={[styles.row, { gap: 8 }]}>
                      <Pressable
                        onPress={() => selectWidgetTeam(isWidgetTeam ? null : team.id)}
                        style={[
                          styles.chip,
                          {
                            paddingVertical: 6,
                            paddingHorizontal: 10,
                            backgroundColor: isWidgetTeam ? c.brand : c.surfaceElevated,
                            borderColor: isWidgetTeam ? c.brand : c.border,
                          },
                        ]}
                      >
                        <Text style={[DS.typography.micro, { color: isWidgetTeam ? "#FFFFFF" : c.textPrimary }]}>
                          {isWidgetTeam ? "Widget ✓" : "Widget"}
                        </Text>
                      </Pressable>
                      <Pressable onPress={() => toggleFavorite(team.id)} hitSlop={8}>
                        <Text style={{ fontSize: 21, color: selected ? c.warning : c.textSecondary }}>
                          {selected ? "★" : "☆"}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}

          {tab === "settings" && (
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
              <Text style={[DS.typography.headline, { color: c.textPrimary, marginBottom: 4 }]}>
                {t(lang, "section_appearance")}
              </Text>
              <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
                <Text style={[DS.typography.caption, { color: c.textSecondary, marginBottom: 8 }]}>
                  {t(lang, "label_theme")}
                </Text>
                <View style={styles.segmentRow}>
                  {(["system", "light", "dark"] as ThemeMode[]).map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => changeTheme(m)}
                      style={[
                        styles.segment,
                        { backgroundColor: themeMode === m ? c.brand : c.surfaceElevated },
                      ]}
                    >
                      <Text style={[DS.typography.callout, { color: themeMode === m ? "#FFF" : c.textPrimary }]}>
                        {t(lang, `theme_${m}`)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <Text style={[DS.typography.headline, { color: c.textPrimary, marginTop: 12, marginBottom: 4 }]}>
                {t(lang, "label_language")}
              </Text>
              <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, gap: 6 }]}>
                <View style={styles.langWrap}>
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt.code}
                      onPress={() => changeLang(opt.code)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: lang === opt.code ? c.brand : c.surfaceElevated,
                          borderColor: lang === opt.code ? c.brand : c.border,
                        },
                      ]}
                    >
                      <Text style={[DS.typography.caption, { color: lang === opt.code ? "#FFF" : c.textPrimary }]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <Pressable
                onPress={loadRemote}
                style={[styles.primaryBtn, { backgroundColor: c.brand, marginTop: 12 }]}
              >
                <Text style={[DS.typography.headline, { color: "#FFF" }]}>{t(lang, "refresh_now")}</Text>
              </Pressable>

              <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, marginTop: 8 }]}>
                <Text style={[DS.typography.caption, { color: c.textSecondary, lineHeight: 18 }]}>
                  {t(lang, "widget_guide")}
                </Text>
              </View>
            </ScrollView>
          )}

          <View style={[styles.tabBar, { backgroundColor: c.surface, borderTopColor: c.border }]}>
            {(["matches", "teams", "settings"] as Tab[]).map((item) => {
              const active = tab === item;
              return (
                <Pressable key={item} onPress={() => setTab(item)} style={styles.tabItem}>
                  <View
                    style={[
                      styles.tabPill,
                      { backgroundColor: active ? c.brandSoft : "transparent" },
                    ]}
                  >
                    <Text
                      style={[
                        DS.typography.callout,
                        { color: active ? c.brand : c.textSecondary, fontWeight: active ? "700" : "600" },
                      ]}
                    >
                      {t(lang, `tab_${item}`)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Modal
            visible={!!selectedMatch}
            transparent
            animationType="slide"
            onRequestClose={() => setSelectedMatch(null)}
          >
            <Pressable style={styles.modalBackdrop} onPress={() => setSelectedMatch(null)}>
              <Pressable style={[styles.modalSheet, { backgroundColor: c.surface }]} onPress={() => {}}>
                {selectedMatch && (() => {
                  const accent = DS.leagueAccent[selectedMatch.league];
                  return (
                    <>
                      <View style={[styles.grabber, { backgroundColor: c.border }]} />
                      <View style={[styles.rowBetween, { marginBottom: 14 }]}>
                        <View style={styles.row}>
                          <View style={[styles.dot, { backgroundColor: accent }]} />
                          <Text style={[DS.typography.callout, { color: accent }]}>
                            {t(lang, `league_${selectedMatch.league}`)}
                          </Text>
                        </View>
                        <Text style={[DS.typography.caption, { color: c.textSecondary, fontVariant: ["tabular-nums"] }]}>
                          {countdown(selectedMatch.kickoffUTC, lang)}
                        </Text>
                      </View>

                      <View style={[styles.rowBetween, { marginBottom: 16 }]}>
                        <View style={{ flex: 1, alignItems: "center", gap: 6 }}>
                          <TeamBadge code={teamInitial(selectedMatch.homeTeam)} accent={accent} size={48} />
                          <Text style={[DS.typography.headline, { color: c.textPrimary, textAlign: "center" }]} numberOfLines={2}>
                            {selectedMatch.homeTeam.name}
                          </Text>
                        </View>
                        <View style={{ alignItems: "center", paddingHorizontal: 8 }}>
                          <Text style={[DS.typography.display, { color: c.textPrimary, fontVariant: ["tabular-nums"] }]}>
                            {formatTimeOnly(selectedMatch.kickoffUTC)}
                          </Text>
                          <Text style={[DS.typography.caption, { color: c.textSecondary }]}>
                            {formatDateOnly(selectedMatch.kickoffUTC, lang)}
                          </Text>
                        </View>
                        <View style={{ flex: 1, alignItems: "center", gap: 6 }}>
                          <TeamBadge code={teamInitial(selectedMatch.awayTeam)} accent={accent} size={48} />
                          <Text style={[DS.typography.headline, { color: c.textPrimary, textAlign: "center" }]} numberOfLines={2}>
                            {selectedMatch.awayTeam.name}
                          </Text>
                        </View>
                      </View>

                      <View style={[styles.infoCard, { backgroundColor: c.surfaceElevated, borderColor: c.border }]}>
                        <View style={styles.rowBetween}>
                          <Text style={[DS.typography.caption, { color: c.textSecondary }]}>{t(lang, "channel")}</Text>
                          <View
                            style={[
                              styles.channelPill,
                              {
                                backgroundColor: selectedMatch.isFreeToAir ? c.freeBadgeSoft : c.surface,
                                borderColor: selectedMatch.isFreeToAir ? `${c.freeBadge}44` : c.border,
                              },
                            ]}
                          >
                            <Text style={[DS.typography.micro, { color: selectedMatch.isFreeToAir ? c.freeBadge : c.textPrimary }]}>
                              {selectedMatch.channel} • {t(lang, selectedMatch.isFreeToAir ? "free_to_air" : "subscription")}
                            </Text>
                          </View>
                        </View>
                        {selectedMatch.stadium && (
                          <View style={[styles.rowBetween, { marginTop: 10 }]}>
                            <Text style={[DS.typography.caption, { color: c.textSecondary }]}>{t(lang, "stadium")}</Text>
                            <Text style={[DS.typography.callout, { color: c.textPrimary, flexShrink: 1, textAlign: "right" }]}>
                              {selectedMatch.stadium}
                            </Text>
                          </View>
                        )}
                      </View>

                      <Pressable
                        onPress={() => setSelectedMatch(null)}
                        style={[styles.primaryBtn, { backgroundColor: c.brand, marginTop: 18 }]}
                      >
                        <Text style={[DS.typography.headline, { color: "#FFF" }]}>{t(lang, "close")}</Text>
                      </Pressable>
                    </>
                  );
                })()}
              </Pressable>
            </Pressable>
          </Modal>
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
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: DS.spacing.md,
    paddingTop: DS.spacing.xs,
    paddingBottom: DS.spacing.xs,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  liveDot: { width: 10, height: 10, borderRadius: 5 },
  seasonPill: {
    borderWidth: 1,
    borderRadius: DS.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  scroll: { padding: DS.spacing.md, gap: DS.spacing.sm, paddingBottom: 28 },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: DS.radius.md,
    paddingHorizontal: DS.spacing.sm,
    paddingVertical: 9,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  banner: {
    borderWidth: 1,
    borderRadius: DS.radius.md,
    padding: DS.spacing.sm,
  },
  hero: {
    borderRadius: DS.radius.xl,
    borderWidth: 1,
    padding: DS.spacing.lg,
    gap: DS.spacing.md,
    overflow: "hidden",
  },
  heroAccentStrip: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  heroMeta: { color: "rgba(255,255,255,0.88)", fontSize: 12, fontWeight: "700" },
  heroCountdownPill: {
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: DS.radius.pill,
  },
  heroCountdownText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  heroTeams: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroTeamCol: { flex: 1, alignItems: "center", gap: 4 },
  heroCenterCol: { alignItems: "center", paddingHorizontal: 8, gap: 1 },
  heroCode: { color: "#FFFFFF", fontSize: 20, fontWeight: "800", letterSpacing: 0.3 },
  heroName: { color: "rgba(255,255,255,0.68)", fontSize: 11, fontWeight: "500" },
  heroTime: { color: "#FFFFFF", fontSize: 24, fontWeight: "800", fontVariant: ["tabular-nums"] },
  heroDate: { color: "rgba(255,255,255,0.75)", fontSize: 11, fontWeight: "600" },
  heroVs: { color: "rgba(255,255,255,0.40)", fontSize: 10, fontWeight: "800", marginTop: 2 },
  heroFooter: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.12)",
    paddingTop: DS.spacing.xs,
  },
  heroStadium: { color: "rgba(255,255,255,0.65)", fontSize: 11, fontWeight: "500", flex: 1 },
  heroChannelPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: DS.radius.pill,
  },
  heroChannelText: { fontSize: 11, fontWeight: "800" },
  chipRow: { gap: DS.spacing.xs, paddingVertical: 4 },
  chip: {
    borderWidth: 1,
    borderRadius: DS.radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  emptyBox: {
    borderWidth: 1,
    borderRadius: DS.radius.lg,
    padding: DS.spacing.xl,
    marginTop: 12,
  },
  card: {
    borderWidth: 1,
    borderRadius: DS.radius.lg,
    paddingVertical: DS.spacing.sm + 2,
    paddingHorizontal: DS.spacing.sm + 4,
  },
  cardAccentBar: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 3.5,
  },
  badgePair: { flexDirection: "row", alignItems: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotSmall: { width: 6, height: 6, borderRadius: 3 },
  channelPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: DS.radius.pill,
  },
  segmentRow: { flexDirection: "row", gap: 8 },
  segment: { flex: 1, paddingVertical: 8, borderRadius: DS.radius.md, alignItems: "center" },
  langWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  primaryBtn: { paddingVertical: 14, borderRadius: DS.radius.lg, alignItems: "center" },
  tabBar: { flexDirection: "row", borderTopWidth: 1, paddingVertical: 8, paddingHorizontal: 12 },
  tabItem: { flex: 1, alignItems: "center" },
  tabPill: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: DS.radius.pill },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.52)", justifyContent: "flex-end" },
  modalSheet: {
    padding: DS.spacing.xl,
    paddingTop: DS.spacing.sm,
    borderTopLeftRadius: DS.radius.xl,
    borderTopRightRadius: DS.radius.xl,
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 14,
  },
  infoCard: {
    borderWidth: 1,
    borderRadius: DS.radius.md,
    padding: DS.spacing.sm + 2,
  },
});
