import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { DS, Palette } from "../theme/designSystem";
import { GlassBackdrop } from "./GlassBackdrop";
import { Icon } from "./Icon";
import { LanguageCode, t } from "../i18n/translations";
import { filterLabel, FilterLabel } from "../i18n/filterLabels";
import { designLabel } from "../i18n/designLabels";
import type { LeagueKey } from "../types/match";
import type { ChannelFilter } from "../utils/matchHighlights";
import { activeFilterCount, MatchFilters, NO_FILTERS, TeamScope } from "../utils/matchFilters";

const CHANNELS: [ChannelFilter, string | null][] = [["all", null], ["atv", "ATV / A Spor"], ["trt", "TRT / tabii"], ["bein", "beIN Sports"]];

export function MatchFilterSheet({ visible, palette: p, dark, reduced, lang, filters, leagues, teamName, resultCount, followedCount, onChange, onFollowedLeagues, onClose }: {
  visible: boolean;
  palette: Palette;
  dark: boolean;
  reduced: boolean;
  lang: LanguageCode;
  filters: MatchFilters;
  leagues: LeagueKey[];
  teamName: string | null;
  resultCount: number;
  followedCount: number;
  onChange: (next: MatchFilters) => void;
  onFollowedLeagues: () => void;
  onClose: () => void;
}) {
  const s = React.useMemo(() => makeStyles(p), [p]);
  const f = (key: FilterLabel) => filterLabel(lang, key);
  const set = (patch: Partial<MatchFilters>) => onChange({ ...filters, ...patch });
  const chip = (key: string, label: string, selected: boolean, onPress: () => void, role: "radio" | "checkbox") => (
    <Pressable key={key} accessibilityRole={role} accessibilityState={{ checked: selected }} onPress={onPress} style={[s.chip, selected && s.chipOn]}>
      <Text style={[s.chipText, selected && s.accent]}>{label}</Text>
    </Pressable>
  );
  const group = (title: string, children: React.ReactNode) => (
    <View style={s.group}>
      <Text accessibilityRole="header" style={s.groupTitle}>{title}</Text>
      <View style={s.chips}>{children}</View>
    </View>
  );
  const teams: [TeamScope, string][] = [
    ["all", designLabel(lang, "allTeams")],
    ...(teamName ? [["my_team", teamName] as [TeamScope, string]] : []),
    ["favorites", t(lang, "filter_favorites")],
  ];
  const toggleLeague = (id: LeagueKey) => set({ leagues: filters.leagues.includes(id) ? filters.leagues.filter((l) => l !== id) : [...filters.leagues, id] });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <Pressable accessibilityRole="button" accessibilityLabel={t(lang, "close")} style={s.dismiss} onPress={onClose} />
        <SafeAreaView edges={["bottom"]} style={s.sheet}>
          <GlassBackdrop palette={p} dark={dark} reduced={reduced} radius={DS.radius.xl} strong />
          <View style={s.header}>
            <Text accessibilityRole="header" style={s.title}>{f("filter")}</Text>
            {activeFilterCount(filters) > 0 && (
              <Pressable accessibilityRole="button" onPress={() => onChange(NO_FILTERS)} style={s.clear}>
                <Text style={[s.body, s.accent]}>{f("clear")}</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" accessibilityLabel={t(lang, "close")} onPress={onClose} style={s.close}>
              <Icon name="close" color={p.textPrimary} />
            </Pressable>
          </View>
          <ScrollView style={s.scroll} contentContainerStyle={s.content} bounces={false}>
            {group(f("teams"), teams.map(([id, label]) => chip(id, label, filters.teams === id, () => set({ teams: id }), "radio")))}
            <View style={s.group}>
              {group(f("leagues"), leagues.map((id) => chip(id, t(lang, "league_" + id), filters.leagues.includes(id), () => toggleLeague(id), "checkbox")))}
              <Pressable accessibilityRole="button" onPress={onFollowedLeagues} style={s.link}>
                <Text style={s.linkText}>{t(lang, "followed_leagues")}{followedCount ? " · " + followedCount : ""}</Text>
                <Icon name="chevron" color={p.textSecondary} />
              </Pressable>
            </View>
            {group(f("channel"), <>
              {CHANNELS.map(([id, label]) => chip(id, label ?? t(lang, "filter_all"), filters.channel === id, () => set({ channel: id }), "radio"))}
              {chip("free", t(lang, "free_to_air"), filters.free, () => set({ free: !filters.free }), "checkbox")}
            </>)}
            {group(f("more"), <>
              {chip("highlights", f("highlights"), filters.highlights, () => set({ highlights: !filters.highlights }), "checkbox")}
              {chip("tracked", f("tracked"), filters.tracked, () => set({ tracked: !filters.tracked }), "checkbox")}
            </>)}
          </ScrollView>
          <View style={s.footer}>
            <Pressable accessibilityRole="button" onPress={onClose} style={s.primary}>
              <Text style={s.primaryText}>{f("show").replace("{n}", String(resultCount))}</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function makeStyles(p: Palette) {
  const { spacing: x, radius: r, typography: type, size } = DS;
  return StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
    dismiss: { flex: 1 },
    sheet: { borderTopLeftRadius: r.xl, borderTopRightRadius: r.xl, maxHeight: "88%", overflow: "hidden" },
    header: { flexDirection: "row", alignItems: "center", gap: x.xs, paddingLeft: x.md, paddingRight: x.sm, paddingTop: x.sm },
    title: { ...type.headline, color: p.textPrimary, flex: 1 },
    body: { ...type.body, color: p.textPrimary },
    accent: { color: p.accent },
    clear: { minHeight: size.target, justifyContent: "center", paddingHorizontal: x.xs },
    close: { width: size.target, height: size.target, alignItems: "center", justifyContent: "center" },
    scroll: { flexShrink: 1 },
    content: { paddingHorizontal: x.md, paddingVertical: x.xs, gap: x.md },
    group: { gap: x.xs },
    groupTitle: { ...type.caption, color: p.textSecondary, fontWeight: "600" },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: x.xs },
    chip: { minHeight: size.target, paddingHorizontal: x.sm, justifyContent: "center", borderRadius: r.md, borderWidth: 1, borderColor: p.border, backgroundColor: p.surface },
    chipOn: { backgroundColor: p.accentSoft, borderColor: p.accent },
    chipText: { ...type.body, color: p.textPrimary },
    link: { minHeight: size.target, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: x.xs },
    linkText: { ...type.body, color: p.textSecondary, flexShrink: 1 },
    footer: { paddingHorizontal: x.md, paddingTop: x.xs, paddingBottom: x.sm },
    primary: { minHeight: size.target, borderRadius: r.md, backgroundColor: p.accent, alignItems: "center", justifyContent: "center", padding: x.sm },
    primaryText: { ...type.body, color: p.onAccent, textAlign: "center" },
  });
}
