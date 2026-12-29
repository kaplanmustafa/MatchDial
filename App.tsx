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

function countdown(iso: string, lang: LanguageCode): string {
  const diffSec = Math.floor((new Date(iso).getTime() - Date.now()) / 1000);
  if (diffSec <= -6300) return t(lang, "finished");
  if (diffSec <= 0) return t(lang, "live");
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.max(1, Math.floor((diffSec % 3600) / 60));
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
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
        const [f, th, l, cache] = await Promise.all([
          AsyncStorage.getItem(KEY_FAVS),
          AsyncStorage.getItem(KEY_THEME),
          AsyncStorage.getItem(KEY_LANG),
          AsyncStorage.getItem(KEY_CACHE),
        ]);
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

  useEffect(() => {
    if (!hydrated) return;
    syncWidgetData(payload, favorites, lang);
  }, [hydrated, payload, favorites, lang]);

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
    return sorted.find((m) => favorites.includes(m.homeTeam.id) || favorites.includes(m.awayTeam.id)) ?? sorted[0];
  }, [payload, favorites]);

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: t(lang, "filter_all") },
    { id: "favorites", label: t(lang, "filter_favorites") },
    { id: "super_lig", label: t(lang, "league_super_lig") },
    { id: "champions_league", label: t(lang, "league_champions_league") },
    { id: "europa_league", label: t(lang, "league_europa_league") },
    { id: "conference_league", label: t(lang, "league_conference_league") },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <SafeAreaProvider>
        <SafeAreaView style={[styles.safe, { backgroundColor: c.canvas }]} edges={["top", "left", "right"]}>
        <StatusBar style={isDark ? "light" : "dark"} />

        <View style={styles.header}>
          <Text style={[DS.typography.display, { color: c.textPrimary }]}>MatchDial</Text>
          <Text style={[DS.typography.caption, { color: c.textSecondary }]}>{payload.season}</Text>
        </View>

        {tab === "matches" && (
          <ScrollView
            contentContainerStyle={styles.scroll}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadRemote} tintColor={c.brand} />}
          >
            <TextInput
              placeholder={t(lang, "search_matches")}
              placeholderTextColor={c.textSecondary}
              value={search}
              onChangeText={setSearch}
              style={[styles.search, { backgroundColor: c.surface, borderColor: c.border, color: c.textPrimary }]}
            />

            {syncError && (
              <View style={[styles.banner, { backgroundColor: c.surfaceElevated, borderColor: c.border }]}>
                <Text style={[DS.typography.caption, { color: c.textSecondary }]}>{t(lang, "sync_error")}</Text>
              </View>
            )}

            {heroMatch && !search && (filter === "all" || filter === "favorites") && (
              <Pressable
                onPress={() => setSelectedMatch(heroMatch)}
                style={[styles.hero, { backgroundColor: DS.leagueAccent[heroMatch.league] }]}
              >
                <View style={styles.rowBetween}>
                  <Text style={styles.heroMeta}>{t(lang, `league_${heroMatch.league}`)}</Text>
                  <Text style={styles.heroPill}>{countdown(heroMatch.kickoffUTC, lang)}</Text>
                </View>
                <View style={styles.heroTeams}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.heroCode}>{heroMatch.homeTeam.shortName}</Text>
                    <Text style={styles.heroName} numberOfLines={1}>{heroMatch.homeTeam.name}</Text>
                  </View>
                  <Text style={styles.heroVs}>VS</Text>
                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                    <Text style={styles.heroCode}>{heroMatch.awayTeam.shortName}</Text>
                    <Text style={styles.heroName} numberOfLines={1}>{heroMatch.awayTeam.name}</Text>
                  </View>
                </View>
                <View style={[styles.rowBetween, styles.heroFooter]}>
                  <Text style={styles.heroMeta}>{formatIstanbul(heroMatch.kickoffUTC, lang)}</Text>
                  <Text style={styles.heroPill}>{heroMatch.channel}</Text>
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
                    <Text style={[DS.typography.callout, { color: active ? "#FFF" : c.textPrimary }]}>{f.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {filteredMatches.length === 0 ? (
              <Text style={[DS.typography.body, { color: c.textSecondary, textAlign: "center", marginTop: 32 }]}>
                {t(lang, "empty_matches")}
              </Text>
            ) : (
              filteredMatches.map((m) => {
                const fav = favorites.includes(m.homeTeam.id) || favorites.includes(m.awayTeam.id);
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => setSelectedMatch(m)}
                    style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}
                  >
                    <View style={styles.rowBetween}>
                      <View style={styles.row}>
                        <View style={[styles.dot, { backgroundColor: DS.leagueAccent[m.league] }]} />
                        <Text style={[DS.typography.caption, { color: c.textSecondary }]}>
                          {t(lang, `league_${m.league}`)}
                        </Text>
                      </View>
                      <Text style={[DS.typography.callout, { color: c.textPrimary }]}>
                        {fav ? "★ " : ""}{formatIstanbul(m.kickoffUTC, lang)}
                      </Text>
                    </View>
                    <View style={[styles.rowBetween, { marginTop: 8 }]}>
                      <Text style={[DS.typography.headline, { color: c.textPrimary, flex: 1 }]} numberOfLines={1}>
                        {m.homeTeam.name} - {m.awayTeam.name}
                      </Text>
                      <View
                        style={[
                          styles.channelPill,
                          { backgroundColor: m.isFreeToAir ? c.freeBadgeSoft : c.brandSoft },
                        ]}
                      >
                        <Text style={[DS.typography.micro, { color: m.isFreeToAir ? c.freeBadge : c.brand }]}>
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
          <ScrollView contentContainerStyle={styles.scroll}>
            <Text style={[DS.typography.body, { color: c.textSecondary, marginBottom: 8 }]}>
              {t(lang, "teams_hint")} ({favorites.length} {t(lang, "selected_count")})
            </Text>
            {allTeams.map((team) => {
              const selected = favorites.includes(team.id);
              return (
                <Pressable
                  key={team.id}
                  onPress={() => toggleFavorite(team.id)}
                  style={[styles.card, styles.rowBetween, { backgroundColor: c.surface, borderColor: c.border }]}
                >
                  <View>
                    <Text style={[DS.typography.headline, { color: c.textPrimary }]}>{team.name}</Text>
                    <Text style={[DS.typography.caption, { color: c.textSecondary }]}>
                      {team.shortName} • {team.country}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 22, color: selected ? c.warning : c.textSecondary }}>
                    {selected ? "★" : "☆"}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {tab === "settings" && (
          <ScrollView contentContainerStyle={styles.scroll}>
            <Text style={[DS.typography.headline, { color: c.textPrimary, marginBottom: 8 }]}>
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

            <Text style={[DS.typography.headline, { color: c.textPrimary, marginTop: 12, marginBottom: 8 }]}>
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

            <Text style={[DS.typography.caption, { color: c.textSecondary, marginTop: 12 }]}>
              {t(lang, "widget_guide")}
            </Text>
          </ScrollView>
        )}

        <View style={[styles.tabBar, { backgroundColor: c.surface, borderTopColor: c.border }]}>
          {(["matches", "teams", "settings"] as Tab[]).map((item) => (
            <Pressable key={item} onPress={() => setTab(item)} style={styles.tabItem}>
              <Text style={[DS.typography.callout, { color: tab === item ? c.brand : c.textSecondary }]}>
                {t(lang, `tab_${item}`)}
              </Text>
            </Pressable>
          ))}
        </View>

        <Modal visible={!!selectedMatch} transparent animationType="slide" onRequestClose={() => setSelectedMatch(null)}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalSheet, { backgroundColor: c.surface }]}>
              {selectedMatch && (
                <>
                  <Text style={[DS.typography.title, { color: c.textPrimary }]}>
                    {selectedMatch.homeTeam.name} - {selectedMatch.awayTeam.name}
                  </Text>
                  <Text style={[DS.typography.caption, { color: c.textSecondary, marginTop: 4 }]}>
                    {t(lang, `league_${selectedMatch.league}`)} • {formatIstanbul(selectedMatch.kickoffUTC, lang)}
                  </Text>
                  <View style={{ marginTop: 16, gap: 6 }}>
                    <Text style={[DS.typography.body, { color: c.textPrimary }]}>
                      {t(lang, "channel")}: {selectedMatch.channel} ({t(lang, selectedMatch.isFreeToAir ? "free_to_air" : "subscription")})
                    </Text>
                    {selectedMatch.stadium && (
                      <Text style={[DS.typography.body, { color: c.textPrimary }]}>
                        {t(lang, "stadium")}: {selectedMatch.stadium}
                      </Text>
                    )}
                  </View>
                  <Pressable onPress={() => setSelectedMatch(null)} style={[styles.primaryBtn, { backgroundColor: c.brand, marginTop: 20 }]}>
                    <Text style={[DS.typography.headline, { color: "#FFF" }]}>{t(lang, "close")}</Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>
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
    alignItems: "baseline",
    paddingHorizontal: DS.spacing.md,
    paddingVertical: DS.spacing.xs,
  },
  scroll: { padding: DS.spacing.md, gap: DS.spacing.sm, paddingBottom: 32 },
  search: {
    borderWidth: 1,
    borderRadius: DS.radius.md,
    paddingHorizontal: DS.spacing.sm,
    paddingVertical: 10,
    fontSize: 15,
  },
  banner: {
    borderWidth: 1,
    borderRadius: DS.radius.md,
    padding: DS.spacing.sm,
  },
  hero: {
    borderRadius: DS.radius.xl,
    padding: DS.spacing.lg,
    gap: DS.spacing.sm,
  },
  heroMeta: { color: "rgba(255,255,255,0.92)", fontSize: 12, fontWeight: "600" },
  heroPill: {
    color: "#FFF",
    fontSize: 11,
    fontWeight: "700",
    backgroundColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: DS.radius.pill,
    overflow: "hidden",
  },
  heroTeams: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroCode: { color: "#FFF", fontSize: 28, fontWeight: "800" },
  heroName: { color: "rgba(255,255,255,0.88)", fontSize: 13 },
  heroVs: { color: "rgba(255,255,255,0.7)", fontWeight: "700", marginHorizontal: 8 },
  heroFooter: { borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.22)", paddingTop: DS.spacing.xs },
  chipRow: { gap: DS.spacing.xs, paddingVertical: 4 },
  chip: {
    borderWidth: 1,
    borderRadius: DS.radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  card: {
    borderWidth: 1,
    borderRadius: DS.radius.lg,
    padding: DS.spacing.sm + 2,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  channelPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: DS.radius.pill },
  segmentRow: { flexDirection: "row", gap: 8 },
  segment: { flex: 1, paddingVertical: 8, borderRadius: DS.radius.md, alignItems: "center" },
  langWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  primaryBtn: { paddingVertical: 13, borderRadius: DS.radius.lg, alignItems: "center" },
  tabBar: { flexDirection: "row", borderTopWidth: 1, paddingVertical: 12 },
  tabItem: { flex: 1, alignItems: "center" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  modalSheet: {
    padding: DS.spacing.xl,
    borderTopLeftRadius: DS.radius.xl,
    borderTopRightRadius: DS.radius.xl,
  },
});
