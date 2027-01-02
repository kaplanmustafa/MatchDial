import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { DS, Palette } from "../theme/designSystem";
import type { LanguageCode } from "../i18n/translations";
import type { MatchesPayload } from "../types/match";
import { wearLabel } from "../i18n/wearLabels";
import { centerLabel } from "../i18n/centerLabels";
import { teamForm } from "../utils/matchCenter";
import { Icon } from "./Icon";

export function StandingsScreen({
  palette: p,
  lang,
  payload,
  favorites,
}: {
  palette: Palette;
  lang: LanguageCode;
  payload: MatchesPayload;
  favorites: string[];
}) {
  const [onlyFav, setOnlyFav] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const { spacing: x, radius: r, typography: t } = DS;
  const w = (k: Parameters<typeof wearLabel>[1]) => wearLabel(lang, k);
  const rows = useMemo(
    () =>
      Object.values(payload.standings ?? {})
        .filter((row) => Number.isInteger(row.rank) && row.rank > 0 && (!onlyFav || favorites.includes(row.teamId)))
        .sort((a, b) => a.rank - b.rank),
    [payload.standings, onlyFav, favorites]
  );
  const col = (value: string | number, width: number, bold = false) => (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.75}
      style={[
        bold ? t.body : t.caption,
        {
          width,
          flexShrink: 0,
          textAlign: "right",
          color: bold ? p.textPrimary : p.textSecondary,
          fontVariant: ["tabular-nums"],
        },
      ]}
    >
      {value}
    </Text>
  );
  const resultLabel = (result: string) => w(result === "W" ? "wins" : result === "D" ? "draws" : "losses");
  const resultShort = (result: string) =>
    lang === "tr" ? (result === "W" ? "G" : result === "D" ? "B" : "M") : result === "W" ? "W" : result === "D" ? "D" : "L";
  const maxRank = rows.reduce((m, r) => Math.max(m, r.rank), 0);
  const zoneColor = (rank: number) => {
    if (rank <= 2) return p.accent;
    if (rank <= 4) return "#3B82F6";
    if (maxRank >= 16 && rank >= maxRank - 2) return "#DC2626";
    return "transparent";
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: x.md, paddingBottom: x.xl * 2 + x.md, gap: x.sm }}>
      <View style={{ gap: x.xs }}>
        <Text style={[t.headline, { color: p.textPrimary }]}>{lang === "tr" ? "Süper Lig" : "Turkish Super League"}</Text>
        <Text style={[t.caption, { color: p.textSecondary }]}>{[payload.contextSource, payload.contextAsOf].filter(Boolean).join(" · ") || centerLabel(lang, "missing")}</Text>
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: onlyFav }}
          onPress={() => {
            setOnlyFav((v) => !v);
            setExpanded(null);
          }}
          style={{ minHeight: DS.size.target, flexDirection: "row", gap: x.xs, alignItems: "center" }}
        >
          <Icon name={onlyFav ? "check" : "circle"} color={onlyFav ? p.accent : p.textSecondary} />
          <Text style={[t.body, { color: p.textPrimary, flexShrink: 1 }]}>{w("favoriteOnly")}</Text>
        </Pressable>
      </View>
      <View style={{ backgroundColor: p.surface, borderColor: p.border, borderWidth: 1, borderRadius: r.lg, overflow: "hidden" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: x.xs, padding: x.sm }}>
          {col("#", 24)}
          <Text numberOfLines={1} style={[t.caption, { color: p.textSecondary, flex: 1, minWidth: 0 }]}>
            {lang === "tr" ? "Takım" : "Team"}
          </Text>
          {col(w("played"), 26)}
          {col(w("goalDiff"), 34)}
          {col(w("points"), 34)}
        </View>
        {rows.map((row) => {
          const active = expanded === row.teamId;
          const form = teamForm(payload, row.teamId);
          return (
            <View key={row.teamId} style={{ borderTopWidth: 1, borderTopColor: p.border }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: active }}
                onPress={() => setExpanded(active ? null : row.teamId)}
                style={{
                  minHeight: DS.size.target,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: x.xs,
                  paddingHorizontal: x.sm,
                  paddingVertical: x.xs,
                  backgroundColor: active ? p.accentSoft : p.surface,
                  borderLeftWidth: 3,
                  borderLeftColor: zoneColor(row.rank),
                }}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    t.body,
                    {
                      width: 24,
                      flexShrink: 0,
                      textAlign: "right",
                      color: favorites.includes(row.teamId) ? p.accent : p.textSecondary,
                      fontVariant: ["tabular-nums"],
                    },
                  ]}
                >
                  {row.rank}
                </Text>
                <Text style={[t.body, { color: p.textPrimary, flex: 1, minWidth: 0 }]} numberOfLines={2}>
                  {row.name}
                </Text>
                {col(row.played, 26)}
                {col(row.goalDiff ?? "—", 34)}
                {col(row.points, 34, true)}
              </Pressable>
              {active && (
                <View style={{ padding: x.sm, gap: x.xs, backgroundColor: p.surfaceElevated }}>
                  <Text style={[t.caption, { color: p.textSecondary }]}>
                    {w("wins")} {row.wins} · {w("draws")} {row.draws} · {w("losses")} {row.losses}
                  </Text>
                  <Text style={[t.body, { color: p.textPrimary }]}>{w("form")}</Text>
                  {form.length ? (
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      {form.map((match) => (
                        <View
                          key={match.id}
                          accessible
                          accessibilityLabel={match.opponent + " " + match.teamScore + " – " + match.opponentScore + " " + resultLabel(match.result)}
                          style={{
                            flex: 1,
                            minWidth: 0,
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 2,
                            paddingVertical: x.xs,
                            paddingHorizontal: 4,
                            borderRadius: r.sm,
                            overflow: "hidden",
                            backgroundColor: match.result === "W" ? p.accentSoft : p.surface,
                          }}
                        >
                          <Text numberOfLines={1} style={[t.caption, { color: match.result === "W" ? p.accent : p.textSecondary, fontWeight: "600" }]}>
                            {resultShort(match.result)}
                          </Text>
                          <Text
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.75}
                            style={[t.caption, { color: p.textPrimary, fontVariant: ["tabular-nums"] }]}
                          >
                            {match.teamScore}–{match.opponentScore}
                          </Text>
                          <Text numberOfLines={1} style={[t.caption, { color: p.textSecondary, width: "100%", textAlign: "center" }]}>
                            {match.opponent}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={[t.caption, { color: p.textSecondary }]}>{centerLabel(lang, "missing")}</Text>
                  )}
                </View>
              )}
            </View>
          );
        })}
        {!rows.length && <Text style={[t.caption, { color: p.textSecondary, padding: x.md }]}>{centerLabel(lang, "missing")}</Text>}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: x.sm, paddingHorizontal: x.xs }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: p.accent }} />
          <Text style={[t.caption, { color: p.textSecondary }]}>{lang === "tr" ? "ŞL (1–2)" : "UCL (1–2)"}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#3B82F6" }} />
          <Text style={[t.caption, { color: p.textSecondary }]}>{lang === "tr" ? "Avrupa (3–4)" : "Europe (3–4)"}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#DC2626" }} />
          <Text style={[t.caption, { color: p.textSecondary }]}>{lang === "tr" ? "Düşme Hattı" : "Relegation"}</Text>
        </View>
      </View>
    </ScrollView>
  );
}
