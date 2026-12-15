import assert from "node:assert/strict";
import test from "node:test";
import { sameOrigin } from "../src/lib/http";
import type { Lead, Progress } from "../src/lib/client/api";
import { allowedStatus,canConfirmProposal,isHot,budget } from "../src/lib/client/leads";
import { describeGain,gainMessage } from "../src/lib/client/xp";
import { toggleChecklist } from "../src/lib/client/gear";
import type { Gear } from "../src/lib/client/api";
import { GEAR_DEFINITIONS,gearSummary,canEquip } from "../src/lib/gear/rules";
test("Gear: optional items do not block, optimistic toggle mirrors the server state",()=>{
 const armor=GEAR_DEFINITIONS.find(d=>d.slot==="ARMOR")!;
 const item={slug:armor.slug,equippedAt:null,state:"LOCKED",canEquip:false,checklist:armor.checklist.map(c=>({...c,done:false}))} as unknown as Gear;
 let next=toggleChecklist(item,"signup",true);
 assert.equal(next.state,"IN_PROGRESS");assert.equal(next.canEquip,false);
 for(const id of ["verify","about"])next=toggleChecklist(next,id,true);
 assert.equal(next.canEquip,true);assert.equal(canEquip(next.checklist),true);
 assert.equal(toggleChecklist(next,"signup",false).canEquip,false);
});
test("Gear Score caps unclaimed slots at 90% and stages follow equipped count",()=>{
 const slot=(equipped:boolean,done:boolean)=>({equippedAt:equipped?"2026-12-15T10:00:00Z":null,checklist:[{id:"a",label:"A",done}]});
 assert.deepEqual(gearSummary([]),{equipped:0,total:6,gearScore:0,stage:"PACKING",stageLabel:"Сборы"});
 assert.equal(gearSummary([slot(false,true)]).gearScore,15);
 const ready=gearSummary([slot(true,true),slot(true,true),slot(true,true),slot(false,false),slot(false,false),slot(false,false)]);
 assert.equal(ready.stageLabel,"Готов к выходу");assert.equal(ready.gearScore,50);
 assert.equal(gearSummary(Array.from({length:6},()=>slot(true,true))).stage,"FULL");
});
test("Origin uses the loopback Host retained by Next.js",()=>{
 const request=(host:string,origin:string,site="same-origin")=>new Request("http://localhost:3000/api/test",{method:"POST",headers:{host,origin,"sec-fetch-site":site}});
 assert.equal(sameOrigin(request("127.0.0.1:3000","http://127.0.0.1:3000")),true);
 assert.equal(sameOrigin(request("localhost:3000","http://localhost:3000")),true);
 assert.equal(sameOrigin(request("127.0.0.1:3000","https://attacker.example")),false);
 assert.equal(sameOrigin(request("attacker.example","http://attacker.example")),false);
 assert.equal(sameOrigin(request("127.0.0.1:3000","http://127.0.0.1:3001")),false);
 assert.equal(sameOrigin(request("127.0.0.1:3000","http://127.0.0.1:3000","cross-site")),false);
});
test("HOT ignores imports, unknown dates and future timestamps",()=>{
 const now=Date.parse("2026-12-15T12:00:00Z");
 const p=(sourcePublishedAt:string|null)=>({sourcePublishedAt} as Lead);
 assert.equal(isHot(p(null),now),false);
 assert.equal(isHot(p("2026-12-15T12:01:00Z"),now),false);
 assert.equal(isHot(p("2026-12-15T11:31:00Z"),now),true);
 assert.equal(isHot(p("2026-12-15T11:30:00Z"),now),false);
});
test("Status selector follows the server transition contract",()=>{
 assert.equal(allowedStatus("NEW","COMPLETED"),false);
 assert.equal(allowedStatus("NEW","DISCUSSION"),false);
 assert.equal(allowedStatus("NEW","IN_PROGRESS"),true);
 assert.equal(allowedStatus("IN_PROGRESS","COMPLETED"),true);
 assert.equal(allowedStatus("ARCHIVED","COMPLETED"),false);
 assert.equal(allowedStatus("ARCHIVED","NEW"),true);
});
test("Proposal can be confirmed only once",()=>{
 assert.equal(canConfirmProposal({status:"NEW",proposalSentAt:null}),true);
 assert.equal(canConfirmProposal({status:"PROPOSAL_SENT",proposalSentAt:"2026-12-15T10:00:00Z"}),false);
 assert.equal(canConfirmProposal({status:"IN_PROGRESS",proposalSentAt:"2026-12-15T10:00:00Z"}),false);
 assert.equal(canConfirmProposal({status:"COMPLETED",proposalSentAt:null}),false);
});
test("XP toast names the daily bonus and level-up from progress snapshots",()=>{
 const quest=(id:string,title:string,rewardXp:number,completedAt:string|null)=>({id,title,rewardXp,completedAt});
 const snapshot=(xp:number,level:number,forgeDone:boolean)=>({xp,level,quests:[quest("q1","Кузница",20,forgeDone?"2026-12-15T10:00:00Z":null),quest("q2","Разведка",30,null)]}) as unknown as Progress;
 const gain=describeGain(snapshot(95,1,false),snapshot(125,2,true));
 assert.deepEqual(gain,{total:30,questBonuses:[{title:"Кузница",rewardXp:20}],levelUp:2});
 assert.equal(gainMessage("Заметка добавлена",gain),"Заметка добавлена · +30 XP · дейлик «Кузница» закрыт (+20 XP включено) · новый уровень 2!");
 assert.equal(gainMessage("Разбор сохранён",describeGain(snapshot(10,1,false),snapshot(10,1,false)),true),"Разбор сохранён · учебный пример, без XP");
 assert.equal(describeGain(snapshot(125,2,true),snapshot(135,2,true)).questBonuses.length,0);
});
test("Budget preserves zero and distinguishes hourly amounts",()=>{
 assert.equal(budget({budgetMinMinor:null,budgetMaxMinor:null} as Lead),"Бюджет обсуждается");
 assert.match(budget({budgetMinMinor:0,budgetMaxMinor:0,currency:"USD",budgetType:"HOURLY"} as Lead),/0.*\/ час/);
});
