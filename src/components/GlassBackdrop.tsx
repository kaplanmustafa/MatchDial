import React from "react";
import { AccessibilityInfo, Platform, StyleSheet, View } from "react-native";
import { GlassView, isLiquidGlassAvailable, isGlassEffectAPIAvailable } from "expo-glass-effect";
import { BlurView } from "expo-blur";
import { Palette } from "../theme/designSystem";

export function useReducedTransparency() {
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    if (Platform.OS !== "ios") return;
    let mounted = true;
    AccessibilityInfo.isReduceTransparencyEnabled()
      .then((value) => {
        if (mounted) setReduced(Boolean(value));
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceTransparencyChanged", (value) => {
      setReduced(Boolean(value));
    });
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

/** Noninteractive material layer; interactive controls are siblings above it. */
export function GlassBackdrop({
  palette,
  dark,
  reduced,
  radius,
  strong = false,
  liquid = false,
}: {
  palette: Palette;
  dark: boolean;
  reduced: boolean;
  radius: number;
  strong?: boolean;
  liquid?: boolean;
}) {
  const native = !reduced && Platform.OS === "ios" && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  const blur = !reduced && Platform.OS === "ios" && !native;
  const shape = { borderRadius: radius };
  const liquidScrim = dark ? "rgba(16,20,19,0.28)" : "rgba(255,255,255,0.34)";
  const liquidBorder = dark ? "rgba(255,255,255,0.20)" : "rgba(255,255,255,0.78)";
  const liquidTop = dark ? "rgba(255,255,255,0.38)" : "rgba(255,255,255,0.95)";
  const fallbackFill = liquid ? (dark ? "rgba(22,28,26,0.72)" : "rgba(248,250,249,0.78)") : strong ? palette.glassScrimStrong : palette.glassScrim;
  const bg = native
    ? liquid
      ? liquidScrim
      : strong
        ? palette.glassScrimStrong
        : palette.glassScrim
    : blur
      ? fallbackFill
      : palette.surface;

  return (
    <View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFillObject, shape, !native && { overflow: "hidden" }]}>
      {native ? (
        <GlassView
          glassEffectStyle="regular"
          colorScheme={dark ? "dark" : "light"}
          tintColor={liquid ? "transparent" : palette.glassTint}
          style={[StyleSheet.absoluteFillObject, shape]}
        />
      ) : blur ? (
        <BlurView intensity={liquid ? 55 : 32} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFillObject} />
      ) : null}
      <View
        style={[
          StyleSheet.absoluteFillObject,
          shape,
          {
            backgroundColor: bg,
            borderWidth: 1,
            borderColor: native || (blur && liquid) ? (liquid ? liquidBorder : palette.glassEdge) : palette.border,
            borderTopColor: liquid ? liquidTop : palette.glassEdge,
          },
        ]}
      />
    </View>
  );
}
