import { z } from "zod";
import type { GearItem, GithubRepo, PrismaClient } from "../../generated/prisma/client";
import { complete } from "../ai/generation";
import { LOCAL_PROFILE_ID as profileId } from "../game-rules";
import { HttpError } from "../http";
import { award, ensureQuests, progressSnapshot, transaction, type Tx } from "../rpg/engine";
import { checklistSchema, gearPatchSchema, gearSlugSchema } from "../validation";
import { buildGearPrompt, type GearPromptContext } from "./prompts";
import { canEquip, GEAR_DEFINITIONS, gearState, gearSummary, type ChecklistItem } from "./rules";

type Db = PrismaClient | Tx;

/** Создаёт недостающие стартовые слоты. Существующие (прогресс, ссылки, надетые) не трогает. */
export async function ensureGear(tx: Tx): Promise<void> {
  const existing = new Set((await tx.gearItem.findMany({ where: { profileId }, select: { slug: true } })).map((item) => item.slug));
  for (const { checklist, skillKey: _skillKey, ...definition } of GEAR_DEFINITIONS) {
    if (existing.has(definition.slug)) continue;
    await tx.gearItem.create({ data: { ...definition, profileId, checklistJson: checklist.map((item) => ({ ...item, done: false })) } });
  }
}

export function parseChecklist(value: unknown): ChecklistItem[] {
  const parsed = checklistSchema.safeParse(value);
  if (!parsed.success) throw new Error("GearItem.checklistJson: ожидался массив пунктов чек-листа");
  return parsed.data;
}

export function gearView(item: GearItem) {
  const { checklistJson, ...rest } = item;
  const checklist = parseChecklist(checklistJson);
  return { ...rest, checklist, state: gearState({ equippedAt: item.equippedAt, checklist }), canEquip: canEquip(checklist) };
}

export function repoView(repo: GithubRepo) {
  return { ...repo, inArsenal: Boolean(repo.importedCaseId) };
}

async function gearItems(db: Db) {
  return (await db.gearItem.findMany({ where: { profileId }, orderBy: { sortOrder: "asc" } })).map(gearView);
}

async function gearItem(db: Db, slug: string) {
  return db.gearItem.findUniqueOrThrow({ where: { profileId_slug: { profileId, slug: gearSlugSchema.parse(slug) } } });
}

export async function getGear(db: PrismaClient) {
  return transaction(db, async (tx) => {
    await ensureGear(tx);
    const [items, repos, profile] = await Promise.all([
      gearItems(tx),
      tx.githubRepo.findMany({ where: { profileId }, orderBy: { pushedAt: "desc" } }),
      tx.userProfile.findUniqueOrThrow({ where: { id: profileId }, select: { githubUsername: true } }),
    ]);
    return { items, summary: gearSummary(items), repos: repos.map(repoView), githubUsername: profile.githubUsername };
  });
}

export async function updateGear(db: PrismaClient, slug: string, input: z.infer<typeof gearPatchSchema>) {
  return transaction(db, async (tx) => {
    const item = await gearItem(tx, slug);
    let checklist = parseChecklist(item.checklistJson);
    if (input.checklist) {
      if (item.equippedAt) throw new HttpError(409, "Снаряжение уже надето — чек-лист закрыт");
      const changes = new Map(input.checklist.map((entry) => [entry.id, entry.done]));
      for (const id of changes.keys()) if (!checklist.some((entry) => entry.id === id)) throw new HttpError(400, `Неизвестный пункт чек-листа: ${id}`);
      checklist = checklist.map((entry) => ({ ...entry, done: changes.get(entry.id) ?? entry.done }));
    }
    const updated = await tx.gearItem.update({
      where: { id: item.id },
      data: { checklistJson: checklist, ...(input.savedProfileUrl !== undefined ? { savedProfileUrl: input.savedProfileUrl } : {}) },
    });
    const items = await gearItems(tx);
    return { item: gearView(updated), summary: gearSummary(items) };
  });
}

/** Отмечает пункт чек-листа внутри уже открытой транзакции (например, после синхронизации GitHub). */
export async function tickChecklist(tx: Tx, slug: string, id: string) {
  const item = await tx.gearItem.findUnique({ where: { profileId_slug: { profileId, slug } } });
  if (!item || item.equippedAt) return null;
  const checklist = parseChecklist(item.checklistJson);
  if (checklist.find((entry) => entry.id === id)?.done !== false) return gearView(item);
  return gearView(await tx.gearItem.update({ where: { id: item.id }, data: { checklistJson: checklist.map((entry) => (entry.id === id ? { ...entry, done: true } : entry)) } }));
}

/** XP за слот начисляется один раз: ключ gear-equipped:<id> плюс условное обновление equippedAt. */
export async function equipGear(db: PrismaClient, slug: string, now = new Date()) {
  return transaction(db, async (tx) => {
    await ensureQuests(tx, now);
    const item = await gearItem(tx, slug);
    let awarded = false;
    if (!item.equippedAt) {
      if (!canEquip(parseChecklist(item.checklistJson))) throw new HttpError(409, "Сначала отметьте все обязательные пункты чек-листа");
      const definition = GEAR_DEFINITIONS.find((entry) => entry.slot === item.slot);
      const branch = await tx.skillBranch.findUniqueOrThrow({ where: { profileId_key: { profileId, key: definition?.skillKey ?? "COMMUNICATION" } } });
      const { count } = await tx.gearItem.updateMany({ where: { id: item.id, equippedAt: null }, data: { equippedAt: now } });
      if (count === 1) {
        awarded = await award(tx, { action: "GEAR_EQUIPPED", amount: item.xpReward, key: `gear-equipped:${item.id}`, branchId: branch.id, description: item.title, metadata: { slug: item.slug, slot: item.slot } }, now);
      }
    }
    const items = await gearItems(tx);
    return { item: items.find((entry) => entry.id === item.id)!, summary: gearSummary(items), progress: await progressSnapshot(tx, now), awarded };
  });
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

export async function gearPrompt(db: PrismaClient, slug: string) {
  const item = await gearItem(db, slug);
  const [profile, cases, repos, items] = await Promise.all([
    db.userProfile.findUniqueOrThrow({ where: { id: profileId } }),
    db.portfolioCase.findMany({ where: { profileId, isSample: false }, orderBy: { updatedAt: "desc" }, take: 10 }),
    db.githubRepo.findMany({ where: { profileId }, orderBy: { pushedAt: "desc" }, take: 15 }),
    db.gearItem.findMany({ where: { profileId, savedProfileUrl: { not: null } }, orderBy: { sortOrder: "asc" } }),
  ]);
  // Явный список полей исключает настройки ИИ и прочие служебные поля из копируемого контекста.
  const context: GearPromptContext = {
    slot: { slot: item.slot, title: item.title, platform: item.platform, platformUrl: item.platformUrl, checklist: parseChecklist(item.checklistJson).map(({ label, done }) => ({ label, done })) },
    profile: { displayName: profile.displayName, positioning: profile.positioning, tools: stringList(profile.tools), languages: stringList(profile.languages) },
    githubUsername: profile.githubUsername,
    githubRepos: repos.map((repo) => ({ name: repo.name, description: repo.description, language: repo.language, stargazersCount: repo.stargazersCount, pushedAt: repo.pushedAt.toISOString(), htmlUrl: repo.htmlUrl, homepage: repo.homepage, inArsenal: Boolean(repo.importedCaseId) })),
    portfolioCases: cases.map((entry) => ({ title: entry.title, summary: entry.summary, stack: stringList(entry.stack), outcome: entry.outcome, repositoryUrl: entry.repositoryUrl, demoUrl: entry.demoUrl })),
    savedLinks: items.map((entry) => ({ platform: entry.platform, url: entry.savedProfileUrl! })),
  };
  return { profile, prompt: buildGearPrompt(context) };
}

/** web — только собранный промпт; api — дополнительно ответ провайдера (не сохраняется, XP не даёт). */
export async function gearPromptResult(db: PrismaClient, slug: string, mode: "web" | "api", requestFetch: typeof fetch = fetch) {
  const { profile, prompt } = await gearPrompt(db, slug);
  if (mode === "web") return prompt;
  return { ...prompt, output: await complete(profile, prompt, requestFetch) };
}
