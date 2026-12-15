import type { Prisma, PrismaClient } from "../../generated/prisma/client";
import { ACTION_XP, DAILY_QUESTS, LOCAL_PROFILE_ID as profileId } from "../game-rules";
import { localDay } from "../local-day";
import { GEAR_DEFINITIONS } from "../gear/rules";
import { progression, streak } from "./progression";
export type Tx = Prisma.TransactionClient;
type AwardBase = { key: string; branchId: string; projectId?: string; portfolioCaseId?: string; sniper?: boolean; description?: string; metadata?: Prisma.InputJsonValue };
// Награда за снаряжение задаётся слотом (GearItem.xpReward), остальные — таблицей ACTION_XP.
export type AwardEvent = AwardBase & ({ action: keyof typeof ACTION_XP } | { action: "GEAR_EQUIPPED"; amount: number });
export async function ensureQuests(tx: Tx, now = new Date()) {
  const profile = await tx.userProfile.findUniqueOrThrow({ where: { id: profileId } });
  const day = localDay(now, profile.timeZone);
  for (const definition of DAILY_QUESTS) await tx.dailyQuest.upsert({ where: { profileId_day_type: { profileId, day, type: definition.type } }, update: {}, create: { ...definition, profileId, day, timeZone: profile.timeZone } });
  return { profile, day };
}
export async function award(tx: Tx, event: AwardEvent, now = new Date()) {
  const { profile, day } = await ensureQuests(tx, now);
  if (await tx.xpLog.findUnique({ where: { profileId_idempotencyKey: { profileId, idempotencyKey: event.key } } })) return false;
  const amount = event.action === "GEAR_EQUIPPED" ? event.amount : ACTION_XP[event.action];
  await tx.xpLog.create({ data: { profileId, skillBranchId: event.branchId, projectId: event.projectId, portfolioCaseId: event.portfolioCaseId, action: event.action, amount, idempotencyKey: event.key, description: event.description ?? event.action, activityDay: day, timeZone: profile.timeZone, metadata: event.metadata, createdAt: now } });
  const type = event.action === "PROJECT_REVIEWED" ? "SCOUT" : event.action === "PROPOSAL_SENT" && event.sniper ? "SNIPER" : ["NOTE_ADDED","MILESTONE_COMPLETED","PORTFOLIO_CASE_ADDED"].includes(event.action) ? "FORGE" : null;
  if (type) {
    const quest = await tx.dailyQuest.findUniqueOrThrow({ where: { profileId_day_type: { profileId, day, type } } });
    if (quest.progress < quest.target) {
      const complete = quest.progress + 1 === quest.target;
      await tx.dailyQuest.update({ where: { id: quest.id }, data: { progress: { increment: 1 }, completedAt: complete ? now : null } });
      if (complete) {
        const branch = type === "FORGE" ? event.branchId : (await tx.skillBranch.findUniqueOrThrow({ where: { profileId_key: { profileId, key: "COMMUNICATION" } } })).id;
        await tx.xpLog.create({ data: { profileId, skillBranchId: branch, dailyQuestId: quest.id, action: "DAILY_QUEST_COMPLETED", amount: quest.rewardXp, idempotencyKey: `daily-quest:${quest.id}`, description: quest.title, activityDay: day, timeZone: profile.timeZone, createdAt: now } });
      }
    }
  }
  return true;
}
export async function progressSnapshot(tx: Tx, now = new Date()) {
  const { day } = await ensureQuests(tx, now);
  const logs = await tx.xpLog.groupBy({ by: ["skillBranchId"], where: { profileId }, _sum: { amount: true } });
  const branches = await tx.skillBranch.findMany({ where: { profileId }, orderBy: { sortOrder: "asc" } });
  const quests = await tx.dailyQuest.findMany({ where: { profileId, day } });
  const completed = await tx.dailyQuest.groupBy({ by: ["day"], where: { profileId, completedAt: { not: null } }, _count: true });
  const closed = await tx.xpLog.count({ where: { profileId, action: "PROJECT_COMPLETED" } });
  const equipped = await tx.gearItem.count({ where: { profileId, equippedAt: { not: null } } });
  const player = progression(logs.reduce((sum, row) => sum + (row._sum.amount ?? 0), 0));
  return { ...player, streak: streak(completed.filter(d => d._count === 3).map(d => d.day), day), rank: closed >= 5 ? "Буст ставок x1.5–2" : player.level >= 4 ? "Первые постоянные клиенты" : "Наработка отзывов", completedProjects: closed, gear: { equipped, total: GEAR_DEFINITIONS.length }, quests, branches: branches.map(branch => ({ ...branch, ...progression(logs.find(row => row.skillBranchId === branch.id)?._sum.amount ?? 0) })) };
}
export async function transaction<T>(db: PrismaClient, work: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try { return await db.$transaction(work, { timeout: 15000 }); }
    catch (e) { const code = typeof e === "object" && e !== null && "code" in e ? e.code : null; if (attempt >= 2 || !["P2034","P1008","P2002"].includes(String(code))) throw e; }
  }
}
