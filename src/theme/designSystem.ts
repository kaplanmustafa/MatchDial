import { LeagueKey } from "../types/match";

export type ThemeMode = "system" | "light" | "dark";

export interface Palette {
  canvas: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  brand: string;
  brandSoft: string;
  freeBadge: string;
  freeBadgeSoft: string;
  warning: string;
  danger: string;
  heroText: string;
}

export const DS = {
  spacing: {
    xxs: 4,
    xs: 8,
    sm: 12,
    md: 16,
    lg: 20,
    xl: 24,
    xxl: 32,
  },
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 22,
    pill: 999,
  },
  typography: {
    display: { fontSize: 26, fontWeight: "800" as const },
    title: { fontSize: 20, fontWeight: "700" as const },
    headline: { fontSize: 16, fontWeight: "600" as const },
    body: { fontSize: 15, fontWeight: "400" as const },
    callout: { fontSize: 13, fontWeight: "600" as const },
    caption: { fontSize: 12, fontWeight: "500" as const },
    micro: { fontSize: 11, fontWeight: "700" as const },
  },
  palettes: {
    light: {
      canvas: "#F5F7FA",
      surface: "#FFFFFF",
      surfaceElevated: "#EDF2F5",
      border: "#DCE3E9",
      textPrimary: "#121A21",
      textSecondary: "#61707F",
      brand: "#0D8556",
      brandSoft: "rgba(13, 133, 86, 0.12)",
      freeBadge: "#128F4D",
      freeBadgeSoft: "rgba(18, 143, 77, 0.14)",
      warning: "#E6990D",
      danger: "#D92A38",
      heroText: "#FFFFFF",
    } satisfies Palette,
    dark: {
      canvas: "#0D1217",
      surface: "#192129",
      surfaceElevated: "#242F3A",
      border: "#33404D",
      textPrimary: "#F2F7FA",
      textSecondary: "#A1B0BF",
      brand: "#29C282",
      brandSoft: "rgba(41, 194, 130, 0.18)",
      freeBadge: "#3DD180",
      freeBadgeSoft: "rgba(61, 209, 128, 0.18)",
      warning: "#FABF33",
      danger: "#F04C59",
      heroText: "#FFFFFF",
    } satisfies Palette,
  },
  leagueAccent: {
    super_lig: "#D92938",
    champions_league: "#1F42B8",
    europa_league: "#ED7014",
    conference_league: "#0D9957",
    turkish_cup: "#8F2E47",
    super_cup: "#D97706",
  } satisfies Record<LeagueKey, string>,
  leagueShort: {
    super_lig: "Süper Lig",
    champions_league: "UCL",
    europa_league: "UEL",
    conference_league: "UECL",
    turkish_cup: "ZTK",
    super_cup: "Süper Kupa",
  } satisfies Record<LeagueKey, string>,
};
