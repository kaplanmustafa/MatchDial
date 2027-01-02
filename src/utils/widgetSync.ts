import { Platform } from "react-native";
import { isLive } from "./matchCenter";
import { upcomingFixtures } from "./fixtures";
import { t, LanguageCode } from "../i18n/translations";
import { MatchesPayload, MatchItem, TeamRecentResult, TeamStanding } from "../types/match";

export const APP_GROUP_ID = "group.com.kaplanmustafa.matchdial";
export const WIDGET_STORAGE_KEY = "widget_payload_v1";
export const WIDGET_TEAM_KEY = "widget_selected_team_v1";
export const WIDGET_KIND = "MatchDialNextMatch";

export interface WidgetMatchPayloadItem {
  id: string;
  homeId: string;
  awayId: string;
  homeName: string;
  awayName: string;
  homeShort: string;
  awayShort: string;
  league: string;
  leagueName: string;
  kickoffUTC: string;
  kickoffText: string;
  channel: string;
  isFreeToAir: boolean;
  isFavorite: boolean;
  status?: string;
  homeScore?: number | null;
  awayScore?: number | null;
  displayClock?: string | null;
  scoreUpdatedAt?: string;
}

export interface WidgetSharedPayload {
  updatedAt: string;
  language: string;
  favoriteIds: string[];
  selectedTeamId?: string | null;
  selectedTeamName?: string | null;
  recentResults?: Record<string, TeamRecentResult[]>;
  standings?: Record<string,TeamStanding>;
  matches: WidgetMatchPayloadItem[];
}

const MONTHS_FALLBACK = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

function formatIstanbulFallback(date: Date): string {
  const tr = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  const day = tr.getUTCDate();
  const mon = MONTHS_FALLBACK[tr.getUTCMonth()] ?? "";
  const hh = String(tr.getUTCHours()).padStart(2, "0");
  const mm = String(tr.getUTCMinutes()).padStart(2, "0");
  return `${day} ${mon} ${hh}:${mm}`;
}

function formatIstanbulKickoff(iso: string, lang: LanguageCode): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(lang, {
      timeZone: "Europe/Istanbul",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return formatIstanbulFallback(date);
  }
}

function isFavoriteMatch(match: MatchItem, favorites: string[]): boolean {
  return favorites.includes(match.homeTeam.id) || favorites.includes(match.awayTeam.id);
}

function matchesSelectedTeam(match: MatchItem, teamId: string | null): boolean {
  if (!teamId) return true;
  const target = teamId.toLowerCase();
  return (
    match.homeTeam.id.toLowerCase() === target ||
    match.awayTeam.id.toLowerCase() === target
  );
}

export function buildWidgetPayload(
  payload: MatchesPayload,
  favorites: string[],
  lang: LanguageCode,
  selectedTeamId: string | null = null,
  selectedTeamName: string | null = null
): WidgetSharedPayload {
  const sourceList = upcomingFixtures(payload.matches, Date.now());

  let ordered: MatchItem[];
  if (selectedTeamId) {
    const teamGames = sourceList.filter((m) => matchesSelectedTeam(m, selectedTeamId));
    ordered = teamGames;
  } else {
    const favMatches = sourceList.filter((m) => isFavoriteMatch(m, favorites));
    const otherMatches = sourceList.filter((m) => !isFavoriteMatch(m, favorites));
    ordered = favMatches.length > 0 ? [...favMatches, ...otherMatches] : sourceList;
  }

  const matches: WidgetMatchPayloadItem[] = ordered.slice(0, 18).map((m) => ({
    id: m.id,
    homeId: m.homeTeam.id,
    awayId: m.awayTeam.id,
    homeName: m.homeTeam.name,
    awayName: m.awayTeam.name,
    homeShort: m.homeTeam.shortName,
    awayShort: m.awayTeam.shortName,
    league: m.league,
    leagueName: t(lang, `league_${m.league}`),
    kickoffUTC: m.kickoffUTC,
    kickoffText: formatIstanbulKickoff(m.kickoffUTC, lang),
    channel: m.channel,
    isFreeToAir: Boolean(m.isFreeToAir),
    isFavorite: isFavoriteMatch(m, favorites),
    status: m.status==="live"&&!isLive(m,Date.now())?"scheduled":m.status,
    homeScore: isLive(m,Date.now())?m.homeScore??null:null,
    awayScore: isLive(m,Date.now())?m.awayScore??null:null,
    displayClock: isLive(m,Date.now())?m.displayClock??null:null,
    scoreUpdatedAt: m.scoreUpdatedAt,
  }));

  return {
    updatedAt: payload.updatedAt || new Date().toISOString(),
    language: lang,
    favoriteIds: favorites,
    selectedTeamId,
    selectedTeamName,
    recentResults: payload.recentResults ?? {},
    standings: payload.standings ?? {},
    matches,
  };
}

export function syncWidgetData(
  payload: MatchesPayload,
  favorites: string[],
  lang: LanguageCode,
  selectedTeamId: string | null = null,
  selectedTeamName: string | null = null
): void {
  if (Platform.OS !== "ios") return;

  try {
    const { ExtensionStorage } = require("@bacons/apple-targets") as {
      ExtensionStorage: {
        new (appGroup: string): {
          set: (key: string, value: string | undefined) => void;
        };
        reloadWidget: (name?: string) => void;
      };
    };

    const storage = new ExtensionStorage(APP_GROUP_ID);
    const sharedPayload = buildWidgetPayload(payload, favorites, lang, selectedTeamId, selectedTeamName);
    storage.set(WIDGET_STORAGE_KEY, JSON.stringify(sharedPayload));
    storage.set(WIDGET_TEAM_KEY, selectedTeamId ?? "all");
    ExtensionStorage.reloadWidget(WIDGET_KIND);
    ExtensionStorage.reloadWidget();
  } catch {
    // Ignore when running inside Expo Go where the native ExtensionStorage module isn't linked.
  }
}
