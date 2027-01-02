import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { DS, Palette } from "../theme/designSystem";
import type { TeamInfo } from "../types/match";
import { teamColors } from "../utils/teamColors";

/** Generic two-colour tile with the team's abbreviation; not a club crest. The name is always shown beside it. */
export function TeamMark({ team, palette: p, large = false }: { team: TeamInfo; palette: Palette; large?: boolean }) {
  const colors = teamColors(team.id);
  const size = large ? DS.size.heroMark : DS.size.mark;
  const label = (team.shortName || team.name.slice(0, 3)).toUpperCase();
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.tile, { width: size, height: size, borderRadius: large ? DS.radius.md : DS.radius.sm, borderColor: p.border, backgroundColor: colors?.fill ?? p.surfaceElevated }]}
    >
      <View style={styles.center}>
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={[styles.text, { fontSize: large ? (label.length > 3 ? 13 : 15) : label.length > 3 ? 8.5 : 10.5, lineHeight: large ? 20 : 14, color: colors?.text ?? p.textPrimary }]}
        >
          {label}
        </Text>
      </View>
      {colors && <View style={{ height: large ? 7 : 5, backgroundColor: colors.stripe }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { flexShrink: 0, borderWidth: 1, overflow: "hidden" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  text: { fontWeight: "700", textAlign: "center" },
});
