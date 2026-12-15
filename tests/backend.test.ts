import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { seedDatabase } from "../prisma/seed";
import { ensureDatabaseFile } from "../src/lib/database-file";
import { paste,review,changeStatus,addActivity,saveCase,updateCase,xpJournal } from "../src/lib/projects/service";
import { pasteSchema,xpQuerySchema } from "../src/lib/validation";
import { progressSnapshot,transaction } from "../src/lib/rpg/engine";
import { progression,streak } from "../src/lib/rpg/progression";
import { syncFreelancehunt } from "../src/lib/freelancehunt/sync";
import { generate,saveResult,promptFor } from "../src/lib/ai/generation";
import { handle,body } from "../src/lib/http";

test("Пороги уровня и календарный стрик",()=>{
  assert.deepEqual([0,99,100,299,300,600].map(x=>progression(x).level),[1,1,2,2,3,4]);
  assert.equal(streak(["2026-03-28","2026-03-29"],"2026-03-30"),2);
  assert.equal(streak(["2026-03-28"],"2026-03-30"),0);
});
test("HTTP отклоняет cross-origin и неверный JSON",async()=>{
  const req=new Request("http://localhost/api",{method:"POST",headers:{origin:"https://evil.example"}});
  assert.equal((await handle(req,async()=>({ok:true}))).status,403);
  const bad=new Request("http://localhost/api",{method:"POST",headers:{"content-type":"application/json"},body:"{"});
  assert.equal((await handle(bad,()=>body(bad,pasteSchema))).status,400);
});
test("Бэкенд работает на отдельной SQLite базе",async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),"rpg-backend-"));const url=`file:${path.join(dir,"test.db")}`;
 const db=new PrismaClient({adapter:new PrismaBetterSqlite3({url})});
 try {
  await ensureDatabaseFile(url);
  execFileSync(process.execPath,["node_modules/prisma/build/index.js","migrate","deploy"],{env:{...process.env,DATABASE_URL:url},stdio:"pipe"});
  const now=new Date("2026-12-15T10:00:00Z");await seedDatabase(db,now);
  const input=pasteSchema.parse({rawText:"Нужен Telegram-бот для записи клиентов",platform:"TELEGRAM",skillBranchId:"skill-bots"});
  const p=(await paste(db,input)).project;
  await t.test("Quick-Paste дедуплицирует и проверяет ветку",async()=>{
   assert.equal((await paste(db,input)).duplicate,true);
   await assert.rejects(paste(db,{...input,rawText:"другая задача",skillBranchId:"missing"}));
  });
  await t.test("Оценка, отправка, диалог и закрытие дают XP ровно один раз",async()=>{
   await review(db,p.id,{score:8,summary:"Понятное ТЗ",redFlags:[]},now);
   await review(db,p.id,{score:9,summary:"Уточнено",redFlags:[]},now);
   await assert.rejects(changeStatus(db,p.id,{status:"PROPOSAL_SENT"},now));
   await changeStatus(db,p.id,{status:"PROPOSAL_SENT",confirmed:true,finalProposal:"Соберу сценарий записи"},now);
   await changeStatus(db,p.id,{status:"DISCUSSION"},now);
   await changeStatus(db,p.id,{status:"IN_PROGRESS"},now);
   await changeStatus(db,p.id,{status:"COMPLETED"},now);
   await changeStatus(db,p.id,{status:"COMPLETED"},now);
   const state=await transaction(db,tx=>progressSnapshot(tx,now));
   assert.equal(state.xp,395);assert.equal(state.level,3);assert.equal(state.branches.find(b=>b.id==="skill-bots")?.xp,395);
  });
  await t.test("Дейлик завершается с бонусом и новый день создаётся без seed",async()=>{
   for(let i=0;i<4;i++){const q=(await paste(db,{...input,rawText:`Задача номер ${i}`})).project;await review(db,q.id,{score:7,summary:"Проверено",redFlags:[]},now);}
   const state=await transaction(db,tx=>progressSnapshot(tx,now));assert.equal(state.quests.find(q=>q.type==="SCOUT")?.progress,5);assert.equal(state.xp,465);
   const next=await transaction(db,tx=>progressSnapshot(tx,new Date("2026-12-16T10:00:00Z")));assert.equal(next.quests.length,3);assert.ok(next.quests.every(q=>q.progress===0));
  });
  await t.test("Заметка идемпотентна, учебный заказ не получает XP",async()=>{
   const note={eventId:"f4e67127-276b-48cb-84b8-43bebbf9639b",text:"Подготовлен сценарий"};await addActivity(db,p.id,note,false);await addActivity(db,p.id,note,false);
   assert.equal(await db.xpLog.count({where:{action:"NOTE_ADDED"}}),1);
   await review(db,"sample-project-upwork",{score:8,summary:"Учебная оценка",redFlags:[]},now);
   assert.equal(await db.xpLog.count({where:{projectId:"sample-project-upwork"}}),0);
  });
  await t.test("Промпты и черновики сохраняются без XP; WEB блокирует платные вызовы",async()=>{
   const count=await db.xpLog.count();assert.ok((await promptFor(db,p.id,"strategist")).web.includes(p.title));
   await saveResult(db,p.id,"strategist","Готовый черновик");assert.equal((await db.project.findUniqueOrThrow({where:{id:p.id}})).proposalDraft,"Готовый черновик");
   await assert.rejects(saveResult(db,p.id,"scout",'{"score":99}'));
   await assert.rejects(generate(db,p.id,"scout"));assert.equal(await db.xpLog.count(),count);
  });
  await t.test("Три провайдера получают правильный формат и сохраняют ответ",async()=>{
   const names=["OPENAI_MODEL","OPENAI_API_KEY","ANTHROPIC_MODEL","ANTHROPIC_API_KEY","OLLAMA_MODEL"];
   const previous=names.map(name=>process.env[name]);
   try {
    for(const name of names)process.env[name]="test";
    for(const aiProvider of ["OPENAI_COMPATIBLE","ANTHROPIC","OLLAMA"] as const){
     await db.userProfile.update({where:{id:"local-user"},data:{aiMode:"API",aiProvider}});
     const mock:typeof fetch=async(_url,init)=>{
      const payload=JSON.parse(String(init?.body)) as Record<string,unknown>;
      assert.equal(payload.model,"test");
      if(aiProvider==="ANTHROPIC"){assert.ok(payload.system);return Response.json({content:[{type:"text",text:"Ответ Anthropic"}]});}
      assert.ok(Array.isArray(payload.messages));assert.equal(payload.stream,false);
      return Response.json(aiProvider==="OLLAMA"?{message:{content:"Ответ Ollama"}}:{choices:[{message:{content:"Ответ OpenAI"}}]});
     };
     assert.ok((await generate(db,p.id,"strategist",mock)).proposalDraft.startsWith("Ответ"));
    }
   }finally{
    for(let i=0;i<names.length;i++){const name=names[i]!;const value=previous[i];if(value===undefined)delete process.env[name];else process.env[name]=value;}
    await db.userProfile.update({where:{id:"local-user"},data:{aiMode:"WEB"}});
   }
  });
  await t.test("Параллельная оценка не удваивает XP",async()=>{
   const q=(await paste(db,{...input,rawText:"Конкурентная задача"})).project;
   const results=await Promise.allSettled([review(db,q.id,{score:7,summary:"A",redFlags:[]},now),review(db,q.id,{score:8,summary:"B",redFlags:[]},now)]);
   assert.ok(results.some(r=>r.status==="fulfilled"));
   assert.equal(await db.xpLog.count({where:{projectId:q.id,action:"PROJECT_REVIEWED"}}),1);
  });
  await t.test("Freelancehunt: нет токена, пагинация, дедупликация и сохранение статуса",async()=>{
   const options={skillBranchId:"skill-bots",maxPages:3,skills:[]};
   assert.equal((await syncFreelancehunt(db,options,fetch,"")).status,"not_configured");
   const fake:typeof fetch=async()=>Response.json({data:[{id:100,attributes:{name:"Telegram bot",description:"Bot for booking",budget:{amount:1000,currency:"UAH"},skills:[]},links:{self:{web:"https://freelancehunt.com/project/bot/100.html"}}}],links:{next:null}});
   assert.equal((await syncFreelancehunt(db,options,fake,"test-token")).imported,1);
   const lead=await db.project.findFirstOrThrow({where:{externalId:"100"}});await db.project.update({where:{id:lead.id},data:{status:"IN_PROGRESS",proposalDraft:"Keep me"}});
   assert.equal((await syncFreelancehunt(db,options,fake,"test-token")).updated,1);
   assert.equal((await db.project.findUniqueOrThrow({where:{id:lead.id}})).proposalDraft,"Keep me");
   const unsafe:typeof fetch=async()=>Response.json({data:[],links:{next:"https://evil.example/steal"}});
   await assert.rejects(syncFreelancehunt(db,options,unsafe,"test-token"));
   const limited:typeof fetch=async()=>new Response(null,{status:429});await assert.rejects(syncFreelancehunt(db,options,limited,"test-token"));
  });
  await t.test("Арсенал: учебный кейс без XP, перевод в реальный и кейс заказа дают +50 один раз",async()=>{
   const base={summary:"Бот записи",problem:"Записи теряются",solution:"Сценарий и SQLite",stack:["TypeScript"],outcome:"Работает",skillBranchId:"skill-bots"};
   const before=await db.xpLog.count({where:{action:"PORTFOLIO_CASE_ADDED"}});
   const sample=(await saveCase(db,{...base,title:"Учебный",isSample:true})).portfolioCase;
   assert.equal(await db.xpLog.count({where:{action:"PORTFOLIO_CASE_ADDED"}}),before);
   await updateCase(db,sample.id,{isSample:false});await updateCase(db,sample.id,{isSample:true});await updateCase(db,sample.id,{isSample:false});
   assert.equal(await db.xpLog.count({where:{portfolioCaseId:sample.id,action:"PORTFOLIO_CASE_ADDED"}}),1);
   const fromProject=(await saveCase(db,{...base,title:"Из заказа",isSample:true},p.id)).portfolioCase;
   assert.equal(fromProject.isSample,false);assert.equal(fromProject.sourceProjectId,p.id);
   assert.equal(await db.xpLog.count({where:{portfolioCaseId:fromProject.id}}),1);
   await assert.rejects(updateCase(db,"missing-case",{title:"x"}));
  });
  await t.test("Журнал XP фильтрует по ветке, листается и подписывает заказ",async()=>{
   const all=await xpJournal(db,xpQuerySchema.parse({}));
   assert.ok(all.length>0);assert.ok(all.every((e,i)=>i===0||e.createdAt<=all[i-1]!.createdAt));
   const bots=await xpJournal(db,xpQuerySchema.parse({skillBranchId:"skill-bots"}));assert.ok(bots.every(e=>e.skillBranchId==="skill-bots"));
   const page=await xpJournal(db,xpQuerySchema.parse({limit:"2",offset:"1"}));assert.deepEqual(page.map(e=>e.id),all.slice(1,3).map(e=>e.id));
   assert.equal(all.find(e=>e.action==="PROJECT_COMPLETED")?.project?.title,p.title);
   assert.throws(()=>xpQuerySchema.parse({limit:"500"}));
  });
 }finally{await db.$disconnect();await rm(dir,{recursive:true,force:true});}
});
