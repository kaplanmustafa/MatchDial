import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { DS, Palette } from "../theme/designSystem";
import type { LanguageCode } from "../i18n/translations";
import type { MatchItem, MatchesPayload, MatchStatKey, MatchEventKind } from "../types/match";
import { teamResults } from "../utils/teamProfile";
import { readableDetails, statShare, summarizeForm } from "../utils/matchDetails";

const words = {
  tr: {
    overview: "Özet",
    stats: "İstatistik",
    lineups: "Kadrolar",
    events: "Maç olayları",
    comparison: "Takım karşılaştırması",
    recent: "Son 5 doğrulanmış maç · en yeni önce",
    missing: "Kaynak henüz veri sağlamadı.",
    stale: "Son bilinen veri · güncel olmayabilir",
    source: "Kaynak",
    played: "Maç",
    wins: "Galibiyet",
    draws: "Beraberlik",
    losses: "Mağlubiyet",
    goals: "Attığı gol",
    conceded: "Yediği gol",
    home: "Ev sahibi",
    away: "Deplasman",
    starting: "İlk 11",
    W: "G",
    D: "B",
    L: "M",
  },
  en: {
    overview: "Overview",
    stats: "Stats",
    lineups: "Lineups",
    events: "Match events",
    comparison: "Team comparison",
    recent: "Last 5 verified games · latest first",
    missing: "The source has not supplied data yet.",
    stale: "Last known data · may be outdated",
    source: "Source",
    played: "Games",
    wins: "Wins",
    draws: "Draws",
    losses: "Losses",
    goals: "Goals for",
    conceded: "Goals against",
    home: "Home",
    away: "Away",
    starting: "Starting XI",
    W: "W",
    D: "D",
    L: "L",
  },
};
const statLabels: Record<MatchStatKey, [string, string]> = {
  possession: ["Topa sahip olma", "Possession"],
  shots: ["Toplam şut", "Total shots"],
  onTarget: ["İsabetli şut", "Shots on target"],
  corners: ["Korner", "Corners"],
  fouls: ["Faul", "Fouls"],
  yellow: ["Sarı kart", "Yellow cards"],
  red: ["Kırmızı kart", "Red cards"],
  offsides: ["Ofsayt", "Offsides"],
};
const eventLabels: Record<MatchEventKind, [string, string]> = {
  goal: ["Gol", "Goal"],
  ownGoal: ["Kendi kalesine gol", "Own goal"],
  yellow: ["Sarı kart", "Yellow card"],
  red: ["Kırmızı kart", "Red card"],
  substitution: ["Oyuncu değişikliği", "Substitution"],
};

export function MatchCenterDetails({
  match,
  payload,
  now,
  palette,
  lang,
}: {
  match: MatchItem;
  payload: MatchesPayload;
  now: number;
  palette: Palette;
  lang: LanguageCode;
}) {
  const [tab, setTab] = useState<"overview" | "stats" | "lineups">("overview");
  const [side, setSide] = useState<"home" | "away">("home");
  const w = words[lang === "tr" ? "tr" : "en"];
  const li = lang === "tr" ? 0 : 1;
  const s = StyleSheet.create({
    group: { gap: DS.spacing.sm },
    row: { flexDirection: "row", alignItems: "center", gap: DS.spacing.xs },
    between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: DS.spacing.xs },
    tab: {
      flex: 1,
      minWidth: 0,
      minHeight: DS.size.target,
      paddingHorizontal: 6,
      justifyContent: "center",
      alignItems: "center",
      borderRadius: DS.radius.md,
      overflow: "hidden",
    },
    selected: { backgroundColor: palette.accentSoft },
    title: { ...DS.typography.headline, color: palette.textPrimary, flexShrink: 1 },
    body: { ...DS.typography.body, color: palette.textPrimary, flexShrink: 1 },
    caption: { ...DS.typography.caption, color: palette.textSecondary, flexShrink: 1 },
    accent: { color: palette.accent },
    card: {
      padding: DS.spacing.sm,
      backgroundColor: palette.surface,
      borderColor: palette.border,
      borderWidth: 1,
      borderRadius: DS.radius.lg,
      gap: DS.spacing.sm,
      overflow: "hidden",
    },
    bar: { height: 8, borderRadius: DS.radius.sm, flexDirection: "row", overflow: "hidden", backgroundColor: palette.surfaceElevated },
    flex: { flex: 1, minWidth: 0 },
    number: { ...DS.typography.body, color: palette.textPrimary, fontVariant: ["tabular-nums"], flexShrink: 0, minWidth: 36 },
    statLabel: { ...DS.typography.caption, color: palette.textSecondary, flex: 1, minWidth: 0, textAlign: "center" },
    form: {
      flex: 1,
      minWidth: 0,
      minHeight: DS.size.target,
      paddingHorizontal: 4,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: DS.radius.sm,
      backgroundColor: palette.surfaceElevated,
      overflow: "hidden",
    },
    divider: { height: 1, backgroundColor: palette.border },
  });
  const data = readableDetails(match, now);
  const details = data?.details;
  const cutoff = Math.min(now, Date.parse(match.kickoffUTC) - 1);
  const home = summarizeForm(teamResults(payload, match.homeTeam.id, cutoff));
  const away = summarizeForm(teamResults(payload, match.awayTeam.id, cutoff));
  const seg = (id: typeof tab) => (
    <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: tab === id }} onPress={() => setTab(id)} style={[s.tab, tab === id && s.selected]}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={[s.body, tab === id && s.accent]}>
        {w[id]}
      </Text>
    </Pressable>
  );
  const teamHeader = (
    <View style={s.between}>
      <Text style={[s.body, s.flex]} numberOfLines={2}>
        {match.homeTeam.name}
      </Text>
      <Text style={[s.body, s.flex, { textAlign: "right" }]} numberOfLines={2}>
        {match.awayTeam.name}
      </Text>
    </View>
  );
  return (
    <View style={s.group}>
      <View accessibilityRole="tablist" style={s.row}>
        {(["overview", "stats", "lineups"] as const).map(seg)}
      </View>
      {tab === "overview" && (
        <>
          {(match.status === "live" || match.status === "finished") && (
            <View style={s.card}>
              <Text style={s.title}>{w.events}</Text>
              {details?.events.length ? (
                details.events.map((e, i) => (
                  <View key={i} style={s.row}>
                    <Text style={[s.number, { width: 48 }]}>{e.minute}</Text>
                    <View style={s.flex}>
                      <Text style={s.body}>
                        {eventLabels[e.kind][li]}
                        {e.player ? " · " + e.player : ""}
                      </Text>
                      <Text style={s.caption}>{e.side === "home" ? match.homeTeam.name : match.awayTeam.name}</Text>
                    </View>
                  </View>
                ))
              ) : (
                <Text style={s.caption}>{w.missing}</Text>
              )}
            </View>
          )}
          <View style={s.card}>
            <Text style={s.title}>{w.comparison}</Text>
            <Text style={s.caption}>{w.recent}</Text>
            {teamHeader}
            {[home, away].map((v, i) => (
              <View key={i} style={s.group}>
                <Text style={s.caption}>{i === 0 ? match.homeTeam.name : match.awayTeam.name}</Text>
                {v ? (
                  <View style={s.row}>
                    {v.results.map((r, j) => (
                      <View key={j} style={[s.form, r === "W" && s.selected]}>
                        <Text numberOfLines={1} accessibilityLabel={r === "W" ? w.wins : r === "D" ? w.draws : w.losses} style={[s.body, r === "W" && s.accent]}>
                          {w[r as "W" | "D" | "L"]}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={s.caption}>{w.missing}</Text>
                )}
              </View>
            ))}
            {(home || away) && (
              <>
                {(["played", "wins", "draws", "losses", "goals", "conceded"] as const).map((k) => (
                  <View key={k} style={s.between}>
                    <Text style={s.number}>{home?.[k] ?? "–"}</Text>
                    <Text numberOfLines={1} style={s.statLabel}>
                      {w[k]}
                    </Text>
                    <Text style={[s.number, { textAlign: "right" }]}>{away?.[k] ?? "–"}</Text>
                  </View>
                ))}
              </>
            )}
            {payload.contextAsOf && <Text style={s.caption}>{[payload.contextSource, payload.contextAsOf].filter(Boolean).join(" · ")}</Text>}
          </View>
        </>
      )}
      {tab === "stats" && (
        <View style={s.card}>
          <Text style={s.title}>{w.stats}</Text>
          {teamHeader}
          {details?.stats.length ? (
            details.stats.map((r) => (
              <View key={r.key} style={{ gap: DS.spacing.xs }}>
                <View style={s.between}>
                  <Text style={s.number}>
                    {r.home}
                    {r.key === "possession" ? "%" : ""}
                  </Text>
                  <Text numberOfLines={1} style={s.statLabel}>
                    {statLabels[r.key][li]}
                  </Text>
                  <Text style={[s.number, { textAlign: "right" }]}>
                    {r.away}
                    {r.key === "possession" ? "%" : ""}
                  </Text>
                </View>
                <View accessible={false} style={s.bar}>
                  <View style={{ flex: statShare(r.home, r.away), backgroundColor: r.home + r.away === 0 ? palette.border : palette.accent }} />
                  <View style={{ flex: 1 - statShare(r.home, r.away), backgroundColor: palette.border }} />
                </View>
              </View>
            ))
          ) : (
            <Text style={s.caption}>{w.missing}</Text>
          )}
        </View>
      )}
      {tab === "lineups" && (
        <View style={s.card}>
          <Text style={s.title}>{w.starting}</Text>
          <View style={s.row}>
            {(["home", "away"] as const).map((k) => (
              <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: side === k }} onPress={() => setSide(k)} style={[s.tab, side === k && s.selected]}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[s.body, side === k && s.accent]}>
                  {k === "home" ? match.homeTeam.shortName : match.awayTeam.shortName}
                </Text>
              </Pressable>
            ))}
          </View>
          {details?.lineups[side]?.length ? (
            details.lineups[side]!.map((p, i) => (
              <View key={i} style={s.row}>
                <Text style={[s.caption, { width: 32, flexShrink: 0 }]}>{p.number ?? "–"}</Text>
                <Text style={[s.body, s.flex]}>{p.name}</Text>
              </View>
            ))
          ) : (
            <Text style={s.caption}>{w.missing}</Text>
          )}
        </View>
      )}
      {details && (
        <Text style={s.caption}>
          {w.source}: {details.source} · {new Date(details.observedAt).toLocaleString(lang === "tr" ? "tr-TR" : "en-GB")}
          {data?.stale ? " · " + w.stale : ""}
        </Text>
      )}
    </View>
  );
}
