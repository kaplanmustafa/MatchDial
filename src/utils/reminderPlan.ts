import type { MatchItem } from "../types/match";

export const REMINDER_OFFSETS = [1440, 60, 15, 0] as const;
export type ReminderOffset = typeof REMINDER_OFFSETS[number];
export const REMINDER_PREFIX = "matchdial-reminder:";
export type ReminderPlanItem = { id:string; match:MatchItem; minutes:ReminderOffset; at:number };

export function sanitizeOffsets(value:unknown): ReminderOffset[] {
  return Array.isArray(value) ? REMINDER_OFFSETS.filter(offset=>value.includes(offset)) : [];
}

export function buildReminderPlan(matches:MatchItem[], favorites:string[], offsets:ReminderOffset[], now:number):ReminderPlanItem[] {
  const favs=new Set(favorites);
  const seen=new Set<string>();
  const items:ReminderPlanItem[]=[];
  for(const match of matches){
    if(match.status && match.status!=="scheduled")continue;
    if(!favs.has(match.homeTeam.id)&&!favs.has(match.awayTeam.id))continue;
    const kickoff=Date.parse(match.kickoffUTC);
    if(!Number.isFinite(kickoff)||kickoff<=now||kickoff>now+30*86400000)continue;
    for(const minutes of sanitizeOffsets(offsets)){
      const at=kickoff-minutes*60000;
      if(at<=now+1000)continue;
      const id=REMINDER_PREFIX+encodeURIComponent(match.id)+":"+at+":"+minutes;
      if(seen.has(id))continue;
      seen.add(id);
      items.push({id,match,minutes,at});
    }
  }
  return items.sort((a,b)=>a.at-b.at || a.id.localeCompare(b.id)).slice(0,60);
}

