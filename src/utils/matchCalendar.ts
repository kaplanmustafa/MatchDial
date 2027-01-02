import * as Calendar from "expo-calendar";
import type { MatchItem } from "../types/match";
export async function openMatchCalendar(match:MatchItem){
  const startDate=new Date(match.kickoffUTC);
  if(!Number.isFinite(startDate.getTime()))throw new Error("Invalid kickoff");
  return Calendar.createEventInCalendarAsync({
    title:match.homeTeam.name+" – "+match.awayTeam.name,
    startDate,
    endDate:new Date(startDate.getTime()+2*3600000),
    location:match.stadium||undefined,
    notes:match.channel,
    timeZone:"Europe/Istanbul",
  });
}
