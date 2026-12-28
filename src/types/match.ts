export type Sport = "football" | "basketball" | "volleyball" | "motorsport" | "tennis";

export type LeagueKey =
  | "super_lig"
  | "champions_league"
  | "europa_league"
  | "conference_league"
  | "turkish_cup";

export interface TeamInfo {
  id: string;
  name: string;
  shortName: string;
  country: string;
}

export interface MatchItem {
  id: string;
  sport?: Sport;
  league: LeagueKey;
  matchday?: string | null;
  homeTeam: TeamInfo;
  awayTeam: TeamInfo;
  kickoffUTC: string;
  channel: string;
  isFreeToAir?: boolean;
  stadium?: string | null;
  status?: string;
}

export interface MatchesPayload {
  updatedAt: string;
  season: string;
  sourceNote?: string;
  matches: MatchItem[];
}
