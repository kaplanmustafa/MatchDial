import React from "react";
import { AccessibilityInfo, Platform, StyleSheet, View } from "react-native";
import { GlassView, isLiquidGlassAvailable, isGlassEffectAPIAvailable } from "expo-glass-effect";
import { BlurView } from "expo-blur";
import { Palette } from "../theme/designSystem";

export function useReducedTransparency() {
  const [reduced, setReduced] = React.useState(true);
  React.useEffect(() => {
    if (Platform.OS !== "ios") return;
    let mounted = true;
    AccessibilityInfo.isReduceTransparencyEnabled().then(value => { if(mounted) setReduced(value); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceTransparencyChanged", setReduced);
    return () => { mounted = false; sub.remove(); };
  }, []);
  return reduced;
}

/** Noninteractive material layer; interactive controls are siblings above it. */
export function GlassBackdrop({ palette, dark, reduced, radius }: {palette:Palette;dark:boolean;reduced:boolean;radius:number}) {
  const native = !reduced && Platform.OS === "ios" && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  const blur = !reduced && Platform.OS === "ios" && !native;
  const shape = {borderRadius:radius};
  return <View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFillObject, shape, {overflow:"hidden"}]}>
    {native ? <GlassView glassEffectStyle="regular" colorScheme={dark?"dark":"light"} tintColor={palette.glassTint} style={[StyleSheet.absoluteFillObject,shape]}/> :
      blur ? <BlurView intensity={32} tint={dark?"dark":"light"} style={StyleSheet.absoluteFillObject}/> : null}
    <View style={[StyleSheet.absoluteFillObject, shape, {backgroundColor: native || blur ? palette.glassScrim : palette.surface, borderWidth:1,borderColor:palette.border,borderTopColor:palette.glassEdge}]}/>
  </View>;
}
