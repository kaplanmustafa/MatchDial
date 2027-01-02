export type Sport = "football" | "basketball" | "volleyball" | "motorsport" | "tennis";

export type LeagueKey =
  | "super_lig"
  | "champions_league"
  | "europa_league"
  | "conference_league"
  | "turkish_cup"
  | "super_cup"
  | "premier_league"
  | "la_liga"
  | "bundesliga"
  | "serie_a"
  | "ligue_1";

export interface TeamInfo {
  id: string;
  name: string;
  shortName: string;
  country: string;
}

export interface TeamRecentResult {
  id: string;
  opponent: string;
  homeAway: "home" | "away";
  teamScore: number;
  opponentScore: number;
  result: "W" | "D" | "L";
  kickoffUTC: string;
  league: string;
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
  homeScore?: number | null;
  awayScore?: number | null;
  displayClock?: string | null;
  scoreUpdatedAt?: string;
  scoreSource?: string;
  details?: MatchDetails;
}

export interface TeamStanding {
  teamId: string;
  name: string;
  rank: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  goalsFor?: number;
  goalsAgainst?: number;
  goalDiff?: number;
}

export interface MatchesPayload {
  updatedAt: string;
  season: string;
  sourceNote?: string;
  matches: MatchItem[];
  internationalMatches?: MatchItem[];
  recentResults?: Record<string, TeamRecentResult[]>;
  standings?: Record<string, TeamStanding>;
  contextAsOf?: string;
  contextSource?: string;
}


export type MatchStatKey = "possession" | "shots" | "onTarget" | "corners" | "fouls" | "yellow" | "red" | "offsides";
export type MatchEventKind = "goal" | "ownGoal" | "yellow" | "red" | "substitution";
export type MatchSide = "home" | "away";
export interface MatchDetails {
  source: "Highlightly";
  observedAt: string;
  state: "scheduled" | "live" | "finished";
  stats: {key: MatchStatKey; home: number; away: number}[];
  events: {kind: MatchEventKind; side: MatchSide; minute: string; player?: string}[];
  lineups: Partial<Record<MatchSide, {name: string; number?: string}[]>>;
}
