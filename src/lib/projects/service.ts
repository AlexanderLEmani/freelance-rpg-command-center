import { createHash } from "node:crypto";
import type { PrismaClient } from "../../generated/prisma/client";
import { z } from "zod";
import { LOCAL_PROFILE_ID as profileId } from "../game-rules";
import { HttpError } from "../http";
import { award, ensureQuests, progressSnapshot, transaction, type Tx } from "../rpg/engine";
import { pasteSchema, statusSchema, reviewSchema, caseSchema, noteSchema, xpQuerySchema } from "../validation";
export async function project(tx: Tx, id: string) { return tx.project.findFirstOrThrow({ where: { id, profileId } }); }
export async function branch(tx: Tx, id: string) { return tx.skillBranch.findFirstOrThrow({ where: { id, profileId } }); }
export function dedupe(platform: string, raw: string, source?: string | null) {
  let value = raw.normalize("NFKC").replace(/\s+/g," ").trim();
  if (source) { const u = new URL(source); u.hash = ""; for (const key of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/.test(key)) u.searchParams.delete(key); u.searchParams.sort(); value = u.toString(); }
  return createHash("sha256").update(`${platform}:${value}`).digest("hex");
}
export async function paste(db: PrismaClient, input: z.infer<typeof pasteSchema>) {
  return transaction(db, async tx => {
    await ensureQuests(tx); await branch(tx,input.skillBranchId);
    const key = dedupe(input.platform,input.rawText,input.sourceUrl);
    const previous = await tx.project.findUnique({ where: { profileId_dedupeKey: { profileId, dedupeKey: key } } });
    if (previous) return { project: previous, duplicate: true };
    const result = await tx.project.create({ data: { ...input, profileId, dedupeKey: key, title: input.title ?? input.rawText.split("\n")[0]!.slice(0,160), description: input.rawText } });
    return { project: result, duplicate: false };
  });
}
export async function review(db: PrismaClient, id: string, input: z.infer<typeof reviewSchema>, now = new Date()) {
  return transaction(db, async tx => {
    const p = await project(tx,id); await ensureQuests(tx,now);
    if (input.recommendedCaseId) await tx.portfolioCase.findFirstOrThrow({ where: { id: input.recommendedCaseId, profileId } });
    const updated = await tx.project.update({ where: { id }, data: { scoutScore: input.score, scoutSummary: input.summary, scoutRedFlags: input.redFlags, recommendedCaseId: input.recommendedCaseId, reviewedAt: p.reviewedAt ?? now } });
    if (!p.isSample) await award(tx,{ action: "PROJECT_REVIEWED", key: `project-reviewed:${id}`, branchId: p.skillBranchId, projectId: id },now);
    return { project: updated, progress: await progressSnapshot(tx,now) };
  });
}
export async function changeStatus(db: PrismaClient, id: string, input: z.infer<typeof statusSchema>, now = new Date()) {
  return transaction(db, async tx => {
    const p = await project(tx,id); await ensureQuests(tx,now);
    const order = ["NEW","PROPOSAL_SENT","DISCUSSION","IN_PROGRESS","COMPLETED"];
    const before = order.indexOf(p.status), after = order.indexOf(input.status);
    if (input.status !== p.status && input.status !== "ARCHIVED" && p.status !== "ARCHIVED" && after > before + 1 && input.status !== "IN_PROGRESS") throw new HttpError(409,"Недопустимый переход статуса");
    if (p.status === "ARCHIVED" && !["NEW","IN_PROGRESS","ARCHIVED"].includes(input.status)) throw new HttpError(409,"Сначала восстановите заказ");
    const finalProposal = input.finalProposal ?? p.finalProposal;
    if (input.status === "PROPOSAL_SENT" && (!input.confirmed || !finalProposal.trim())) throw new HttpError(400,"Подтвердите ручную отправку и сохраните итоговый отклик");
    const updated = await tx.project.update({ where: { id }, data: { status: input.status, finalProposal,
      proposalSentAt: input.status === "PROPOSAL_SENT" ? p.proposalSentAt ?? now : p.proposalSentAt,
      dialogueStartedAt: input.status === "DISCUSSION" ? p.dialogueStartedAt ?? now : p.dialogueStartedAt,
      startedAt: input.status === "IN_PROGRESS" ? p.startedAt ?? now : p.startedAt,
      completedAt: input.status === "COMPLETED" ? p.completedAt ?? now : p.completedAt,
      archivedAt: input.status === "ARCHIVED" ? now : null } });
    const action = input.status === "PROPOSAL_SENT" ? "PROPOSAL_SENT" : input.status === "DISCUSSION" ? "CLIENT_DIALOGUE" : input.status === "COMPLETED" ? "PROJECT_COMPLETED" : null;
    const keys = { PROPOSAL_SENT: "proposal-sent", CLIENT_DIALOGUE: "client-dialogue", PROJECT_COMPLETED: "project-completed" };
    if (action && !p.isSample) {
      const sample = p.recommendedCaseId ? await tx.portfolioCase.findFirst({ where: { id: p.recommendedCaseId, profileId, isSample: false } }) : null;
      await award(tx,{ action, key: `${keys[action]}:${id}`, branchId: p.skillBranchId, projectId: id, sniper: Boolean(sample) },now);
    }
    return { project: updated, progress: await progressSnapshot(tx,now) };
  });
}
export async function addActivity(db: PrismaClient, id: string, input: z.infer<typeof noteSchema>, milestone: boolean) {
  return transaction(db, async tx => {
    const p = await project(tx,id); await ensureQuests(tx);
    if (milestone && p.status !== "IN_PROGRESS") throw new HttpError(409,"Этапы закрываются только у проекта в работе");
    const key = `${milestone ? "milestone" : "note"}:${id}:${input.eventId}`;
    if (await tx.xpLog.findUnique({ where: { profileId_idempotencyKey: { profileId, idempotencyKey: key } } })) return { project: p, duplicate: true };
    if (p.isSample) throw new HttpError(409,"Добавьте реальный заказ для учёта действий");
    const updated = await tx.project.update({ where: { id }, data: { solutionNotes: [p.solutionNotes,input.text].filter(Boolean).join("\n\n") } });
    await award(tx,{ action: milestone ? "MILESTONE_COMPLETED" : "NOTE_ADDED", key, branchId: p.skillBranchId, projectId: id, metadata: { eventId: input.eventId, text: input.text } });
    return { project: updated, progress: await progressSnapshot(tx) };
  });
}
export async function awardRealCase(tx: Tx, item: { id: string; isSample: boolean; skillBranchId: string; sourceProjectId: string | null }, now = new Date()) {
  if (item.isSample) return;
  await award(tx, {
    action: "PORTFOLIO_CASE_ADDED",
    key: `portfolio-added:${item.id}`,
    branchId: item.skillBranchId,
    portfolioCaseId: item.id,
    projectId: item.sourceProjectId ?? undefined,
  }, now);
}

export async function saveCase(db: PrismaClient, input: z.infer<typeof caseSchema>, projectId?: string) {
  return transaction(db, async tx => {
    await branch(tx, input.skillBranchId);
    await ensureQuests(tx);
    let result;
    if (projectId) {
      const p = await project(tx, projectId);
      if (p.status !== "COMPLETED" || p.isSample) throw new HttpError(409, "Нужен завершённый реальный заказ");
      // Кейс выполненного реального заказа не может быть учебным.
      const data = { ...input, isSample: false };
      result = await tx.portfolioCase.upsert({ where: { sourceProjectId: projectId }, update: data, create: { ...data, profileId, sourceProjectId: projectId } });
    } else {
      result = await tx.portfolioCase.create({ data: { ...input, profileId } });
    }
    await awardRealCase(tx, result);
    return { portfolioCase: result, progress: await progressSnapshot(tx) };
  });
}

/** Перевод учебного кейса в реальный начисляет +50 XP один раз — ключ события тот же, что при создании. */
export async function updateCase(db: PrismaClient, id: string, input: Partial<z.infer<typeof caseSchema>>) {
  return transaction(db, async tx => {
    await tx.portfolioCase.findFirstOrThrow({ where: { id, profileId } });
    if (input.skillBranchId) await branch(tx, input.skillBranchId);
    await ensureQuests(tx);
    const result = await tx.portfolioCase.update({ where: { id }, data: input });
    await awardRealCase(tx, result);
    return { portfolioCase: result, progress: await progressSnapshot(tx) };
  });
}

export async function xpJournal(db: PrismaClient, query: z.infer<typeof xpQuerySchema>) {
  return db.xpLog.findMany({
    where: { profileId, ...(query.skillBranchId ? { skillBranchId: query.skillBranchId } : {}) },
    include: { project: { select: { id: true, title: true } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: query.offset,
    take: query.limit,
  });
}
