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
    xl: 24,
    pill: 999,
  },
  typography: {
    display: { fontSize: 32, fontWeight: "700" as const },
    title: { fontSize: 22, fontWeight: "700" as const },
    headline: { fontSize: 16, fontWeight: "600" as const },
    body: { fontSize: 15, fontWeight: "400" as const },
    callout: { fontSize: 13, fontWeight: "600" as const },
    caption: { fontSize: 12, fontWeight: "500" as const },
    micro: { fontSize: 11, fontWeight: "700" as const },
  },
  palettes: {
    light: {
      canvas: "#F5F6F8",
      surface: "#FFFFFF",
      surfaceElevated: "#ECEFF2",
      border: "#DEE3E8",
      textPrimary: "#152021",
      textSecondary: "#55636A",
      brand: "#116D53",
      brandSoft: "#DFF0E9",
      freeBadge: "#126B48",
      freeBadgeSoft: "#E2F3E9",
      warning: "#8D5908",
      danger: "#B52B41",
      heroText: "#FFFFFF",
    } satisfies Palette,
    dark: {
      canvas: "#101517",
      surface: "#192023",
      surfaceElevated: "#252E31",
      border: "#303B3F",
      textPrimary: "#F3F5F4",
      textSecondary: "#A4B2B4",
      brand: "#A4E8C7",
      brandSoft: "#233D33",
      freeBadge: "#A4E8C7",
      freeBadgeSoft: "#233D33",
      warning: "#F1C074",
      danger: "#FF9CA5",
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
