import { Platform } from "react-native";
import { t, LanguageCode } from "../i18n/translations";
import { MatchesPayload, MatchItem } from "../types/match";

export const APP_GROUP_ID = "group.com.kaplanmustafa.matchdial";
export const WIDGET_STORAGE_KEY = "widget_payload_v1";
export const WIDGET_KIND = "MatchDialNextMatch";

export interface WidgetMatchPayloadItem {
  id: string;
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
}

export interface WidgetSharedPayload {
  updatedAt: string;
  language: string;
  favoriteIds: string[];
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

export function buildWidgetPayload(
  payload: MatchesPayload,
  favorites: string[],
  lang: LanguageCode
): WidgetSharedPayload {
  const cutoffMs = Date.now() - 110 * 60 * 1000;
  const upcoming = [...payload.matches]
    .sort((a, b) => a.kickoffUTC.localeCompare(b.kickoffUTC))
    .filter((m) => {
      const ms = new Date(m.kickoffUTC).getTime();
      return Number.isNaN(ms) || ms >= cutoffMs;
    });

  const sourceList = upcoming.length > 0 ? upcoming : [...payload.matches].sort((a, b) => a.kickoffUTC.localeCompare(b.kickoffUTC));

  const favMatches = sourceList.filter((m) => isFavoriteMatch(m, favorites));
  const otherMatches = sourceList.filter((m) => !isFavoriteMatch(m, favorites));
  const ordered = favMatches.length > 0 ? [...favMatches, ...otherMatches] : sourceList;

  const matches: WidgetMatchPayloadItem[] = ordered.slice(0, 6).map((m) => ({
    id: m.id,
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
  }));

  return {
    updatedAt: payload.updatedAt || new Date().toISOString(),
    language: lang,
    favoriteIds: favorites,
    matches,
  };
}

export function syncWidgetData(
  payload: MatchesPayload,
  favorites: string[],
  lang: LanguageCode
): void {
  if (Platform.OS !== "ios") return;

  try {
    // Lazy require avoids crashing in Expo Go or non-iOS environments without the native module.
    const { ExtensionStorage } = require("@bacons/apple-targets") as {
      ExtensionStorage: {
        new (appGroup: string): {
          set: (key: string, value: string | undefined) => void;
        };
        reloadWidget: (name?: string) => void;
      };
    };

    const storage = new ExtensionStorage(APP_GROUP_ID);
    const sharedPayload = buildWidgetPayload(payload, favorites, lang);
    storage.set(WIDGET_STORAGE_KEY, JSON.stringify(sharedPayload));
    ExtensionStorage.reloadWidget(WIDGET_KIND);
    ExtensionStorage.reloadWidget();
  } catch {
    // Ignore when running inside Expo Go where the native ExtensionStorage module isn't linked.
  }
}
