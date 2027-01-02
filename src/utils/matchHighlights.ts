import type { MatchItem } from "../types/match";

export type ChannelFilter = "all" | "bein" | "trt" | "atv";

const BIG_FOUR = new Set(["galatasaray", "fenerbahce", "besiktas", "trabzonspor"]);

function norm(value: string): string {
  return value
    .toLowerCase()
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .trim();
}

function isBigFourTeam(id: string, name: string): boolean {
  const nId = norm(id);
  const nName = norm(name);
  if (BIG_FOUR.has(nId)) return true;
  for (const key of BIG_FOUR) {
    if (nId.includes(key) || nName.includes(key)) return true;
  }
  return false;
}

export function isDerbyMatch(match: Pick<MatchItem, "homeTeam" | "awayTeam">): boolean {
  return (
    isBigFourTeam(match.homeTeam.id, match.homeTeam.name) &&
    isBigFourTeam(match.awayTeam.id, match.awayTeam.name)
  );
}

export function isHighlightMatch(match: Pick<MatchItem, "league" | "homeTeam" | "awayTeam">): boolean {
  return isDerbyMatch(match) || match.league === "super_cup";
}

export function matchChannelBucket(channel: string, filter: ChannelFilter): boolean {
  if (filter === "all") return true;
  const low = norm(channel);
  if (filter === "bein") return low.includes("bein");
  if (filter === "trt") return low.includes("trt") || low.includes("tabii");
  if (filter === "atv") return low.includes("atv") || low.includes("a spor") || low.includes("aspor");
  return true;
}

export function sanitizeTrackedIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && item.length > 0 && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}
