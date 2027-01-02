import test from "node:test";
import assert from "node:assert/strict";
import {buildReminderPlan,sanitizeOffsets,REMINDER_PREFIX} from "../src/utils/reminderPlan.ts";
const now=Date.parse("2027-01-02T10:00:00Z");
const fixture=(id,offset,home="galatasaray",status="scheduled")=>({id,homeTeam:{id:home},awayTeam:{id:"other"},kickoffUTC:new Date(now+offset*60000).toISOString(),status});
test("favorite reminders use selected offsets and skip past alerts",()=>{
 const plan=buildReminderPlan([fixture("a",120),fixture("b",60,"other-team"),fixture("c",120,"galatasaray","finished")],["galatasaray"],[1440,60,15],now);
 assert.deepEqual(plan.map(p=>p.minutes),[60,15]);
 assert.equal(plan[0].at,now+60*60000);
 assert.ok(plan.every(p=>p.id.startsWith(REMINDER_PREFIX)));
});
test("deduplicates, sorts, caps at 60",()=>{
 const fixtures=Array.from({length:25},(_,i)=>fixture(String(i),2000+i*60));
 const plan=buildReminderPlan([...fixtures,...fixtures],["galatasaray"],[1440,60,15],now);
 assert.equal(plan.length,60);assert.equal(new Set(plan.map(p=>p.id)).size,60);
 assert.ok(plan.every((p,i)=>i===0||p.at>=plan[i-1].at));
});
test("no opt-in schedules nothing; invalid preferences are discarded",()=>{
 assert.deepEqual(buildReminderPlan([fixture("a",2000)],["galatasaray"],[],now),[]);
 assert.deepEqual(sanitizeOffsets([60,60,7,15]),[60,15]);
});
