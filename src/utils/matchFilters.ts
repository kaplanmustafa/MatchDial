import type { LeagueKey, MatchItem } from "../types/match";
import type { HomePreferences, HomeScope } from "./homePreferences";
import { homeMatches } from "./homePreferences.ts";
import { isHighlightMatch, matchChannelBucket } from "./matchHighlights.ts";
import type { ChannelFilter } from "./matchHighlights";

export const MATCH_SCOPES = ["today", "upcoming", "live", "results"] as const;
export type MatchScope = (typeof MATCH_SCOPES)[number];
export type TeamScope = "all" | "my_team" | "favorites";
export type MatchFilters = {
  teams: TeamScope;
  leagues: LeagueKey[];
  channel: ChannelFilter;
  free: boolean;
  highlights: boolean;
  tracked: boolean;
};
export const NO_FILTERS: MatchFilters = { teams: "all", leagues: [], channel: "all", free: false, highlights: false, tracked: false };

/** Number of filter groups in use; drives the badge on the filter button. */
export function activeFilterCount(f: MatchFilters): number {
  return [f.teams !== "all", f.leagues.length > 0, f.channel !== "all", f.free, f.highlights, f.tracked].filter(Boolean).length;
}

/** Maps the saved "start with" preference to a tab and a team filter. */
export function startView(start: HomeScope, hasTeam: boolean): { scope: MatchScope; teams: TeamScope } {
  if (start === "today") return { scope: "today", teams: "all" };
  if (start === "favorites") return { scope: "upcoming", teams: "favorites" };
  return { scope: "upcoming", teams: start === "my_team" && hasTeam ? "my_team" : "all" };
}

/** Followed leagues narrow the list unless a league or the user's own team is picked explicitly. */
export function followedLeaguesApply(f: MatchFilters, prefs: HomePreferences): boolean {
  return prefs.leagues.length > 0 && f.leagues.length === 0 && f.teams !== "my_team";
}

export function applyMatchFilters(
  matches: MatchItem[],
  f: MatchFilters,
  ctx: { prefs: HomePreferences; teamId: string | null; favorites: string[]; trackedIds: string[] }
): MatchItem[] {
  const pool = followedLeaguesApply(f, ctx.prefs) ? homeMatches(matches, ctx.prefs, "all") : matches;
  const has = (m: MatchItem, ids: string[]) => ids.includes(m.homeTeam.id) || ids.includes(m.awayTeam.id);
  return pool.filter(
    (m) =>
      (f.teams !== "my_team" || (!!ctx.teamId && has(m, [ctx.teamId]))) &&
      (f.teams !== "favorites" || has(m, ctx.favorites)) &&
      (!f.leagues.length || f.leagues.includes(m.league)) &&
      matchChannelBucket(m.channel, f.channel) &&
      (!f.free || m.isFreeToAir === true) &&
      (!f.highlights || isHighlightMatch(m)) &&
      (!f.tracked || ctx.trackedIds.includes(m.id))
  );
}
