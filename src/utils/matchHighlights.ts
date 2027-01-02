import type { MatchItem } from "../types/match";
import { canonicalTeamId } from "./teamColors.ts";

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

/**
 * Keep followed matches when the data source renumbers them: same league, same
 * teams, kickoff within three days. Returns the same array when nothing changed.
 */
export function carryTrackedIds(ids: string[], before: MatchItem[], after: MatchItem[]): string[] {
  const current = new Set(after.map((m) => m.id));
  if (ids.every((id) => current.has(id))) return ids;
  const old = new Map(before.map((m) => [m.id, m]));
  const next = ids.map((id) => {
    const was = old.get(id);
    if (current.has(id) || !was) return id;
    const home = canonicalTeamId(was.homeTeam.id), away = canonicalTeamId(was.awayTeam.id);
    return after.find((m) => m.league === was.league && m.homeTeam.id === home && m.awayTeam.id === away &&
      Math.abs(Date.parse(m.kickoffUTC) - Date.parse(was.kickoffUTC)) <= 3 * 86_400_000)?.id ?? id;
  });
  return next.some((id, i) => id !== ids[i]) ? [...new Set(next)] : ids;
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
