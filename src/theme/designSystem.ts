export type ThemeMode = "system" | "light" | "dark";

export interface Palette {
  canvas: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  glassTint: string;
  glassScrim: string;
  glassScrimStrong: string;
  glassText: string;
  glassEdge: string;
}

export const DS = {
  spacing: { xs: 8, sm: 16, md: 24, lg: 32, xl: 48 },
  radius: { sm: 8, md: 16, lg: 24, xl: 32, pill: 999 },
  size: { icon: 24, target: 48, mark: 32, heroMark: 48 },
  typography: {
    title: { fontSize: 32, lineHeight: 40, fontWeight: "600" as const },
    headline: { fontSize: 20, lineHeight: 26, fontWeight: "600" as const },
    body: { fontSize: 16, lineHeight: 24, fontWeight: "400" as const },
    caption: { fontSize: 12, lineHeight: 16, fontWeight: "400" as const },
  },
  palettes: {
    light: {
      canvas: "#F3F4F5", surface: "#FFFFFF", surfaceElevated: "#E8EAEC",
      border: "#D4D8DC", textPrimary: "#14201D", textSecondary: "#4D5855",
      accent: "#08664B", accentSoft: "#D9EEE5", onAccent: "#FFFFFF",
      glassTint: "#FFFFFF18", glassScrim: "#F3F4F5B3", glassScrimStrong: "#F3F4F5E0", glassText: "#24322E", glassEdge: "#FFFFFF",
    } satisfies Palette,
    dark: {
      canvas: "#101413", surface: "#1B211F", surfaceElevated: "#29312E",
      border: "#3B4541", textPrimary: "#F4F7F5", textSecondary: "#B0BDB7",
      accent: "#A4E8C7", accentSoft: "#233B32", onAccent: "#10271D",
      glassTint: "#1B211F18", glassScrim: "#101413BF", glassScrimStrong: "#101413D9", glassText: "#E3EBE7", glassEdge: "#71827A",
    } satisfies Palette,
  },
};

