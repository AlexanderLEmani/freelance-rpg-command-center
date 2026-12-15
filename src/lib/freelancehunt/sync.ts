import { z } from "zod";
import type { PrismaClient } from "../../generated/prisma/client";
import { LOCAL_PROFILE_ID as profileId } from "../game-rules";
import { HttpError } from "../http";
import { branch, dedupe } from "../projects/service";
import { ensureQuests, transaction } from "../rpg/engine";
const itemSchema = z.object({ id: z.union([z.number(),z.string()]).transform(String), attributes: z.object({ name: z.string().min(1), description: z.string().optional(), description_html: z.string().optional(), published_at: z.string().nullable().optional(), budget: z.object({ amount: z.number().nonnegative(), currency: z.string() }).nullable().optional(), skills: z.array(z.object({ id: z.number(), name: z.string() })).default([]) }), links: z.object({ self: z.union([z.string(),z.object({ web: z.string().optional(), api: z.string().optional() })]).optional(), web: z.string().optional() }).optional() });
export const pageSchema = z.object({ data: z.array(itemSchema), links: z.object({ next: z.string().nullable().optional() }).optional() });
export const syncSchema = z.object({ skillBranchId: z.string().min(1), maxPages: z.number().int().min(1).max(10).default(3), skills: z.array(z.number().int().positive()).max(50).default([]) }).strict();
async function performSync(db: PrismaClient, input: z.infer<typeof syncSchema>, requestFetch: typeof fetch = fetch, token = process.env.FREELANCEHUNT_API_TOKEN?.trim()) {
  if (!token) return { status: "not_configured", message: "Добавьте FREELANCEHUNT_API_TOKEN в .env", imported: 0, updated: 0 };
  await branch(db,input.skillBranchId);
  let next: string | null = "https://api.freelancehunt.com/v2/projects";
  const projects = new Map<string,z.infer<typeof itemSchema>>();
  const visited = new Set<string>();
  for (let count = 0; next && count < input.maxPages; count++) {
    const url = new URL(next,"https://api.freelancehunt.com");
    if (url.origin !== "https://api.freelancehunt.com" || url.pathname !== "/v2/projects" || url.username || url.password) throw new HttpError(502,"Некорректная ссылка пагинации Freelancehunt");
    if (visited.has(url.href)) break; visited.add(url.href);
    let response: Response;
    try { response = await requestFetch(url,{ headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, signal: AbortSignal.timeout(15000), redirect: "error", cache: "no-store" }); } catch { throw new HttpError(502,"Freelancehunt недоступен или не ответил вовремя"); }
    if (response.status === 401 || response.status === 403) throw new HttpError(502,"Freelancehunt отклонил токен: проверьте доступ в .env");
    if (response.status === 429) throw new HttpError(429,"Лимит Freelancehunt: повторите синхронизацию позже");
    if (!response.ok) throw new HttpError(502,`Freelancehunt: HTTP ${response.status}`);
    const parsed = pageSchema.safeParse(await response.json());
    if (!parsed.success) throw new HttpError(502,"Неожиданный формат ответа Freelancehunt");
    for (const item of parsed.data.data) if (!input.skills.length || item.attributes.skills.some(s => input.skills.includes(s.id))) projects.set(item.id,item);
    next = parsed.data.links?.next ?? null;
  }
  return transaction(db,async tx => {
    await ensureQuests(tx);
    let imported = 0, updated = 0;
    for (const item of projects.values()) {
      const a = item.attributes;
      const rawText = a.description ?? a.description_html?.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim() ?? a.name;
      const self = item.links?.self;
      const candidate = typeof self === "object" ? self.web : item.links?.web;
      const sourceUrl = candidate && /^https:\/\/freelancehunt\.com\//.test(candidate) ? candidate : null;
      const published = a.published_at ? new Date(a.published_at) : null;
      const budget = a.budget && ["UAH","USD","EUR","RUB"].includes(a.budget.currency) ? Math.round(a.budget.amount * 100) : null;
      if (budget !== null && budget > 2147483647) throw new HttpError(502,"Бюджет источника превышает допустимый диапазон");
      const data = { title: a.name, description: rawText, rawText, sourceUrl, sourcePublishedAt: published && Number.isFinite(published.getTime()) ? published : null, budgetMinMinor: budget, budgetMaxMinor: budget, budgetType: budget === null ? "UNKNOWN" as const : "FIXED" as const, currency: budget === null ? null : a.budget!.currency, tags: a.skills.map(s => s.name), lastSyncedAt: new Date() };
      const where = { profileId_platform_externalId: { profileId, platform: "FREELANCEHUNT" as const, externalId: item.id } };
      const existing = await tx.project.findUnique({ where });
      if (existing) { await tx.project.update({ where, data }); updated++; }
      else {
        const key = dedupe("FREELANCEHUNT",rawText,sourceUrl);
        const pasted = await tx.project.findUnique({ where: { profileId_dedupeKey: { profileId, dedupeKey: key } } });
        if (pasted) { await tx.project.update({ where: { id: pasted.id }, data: { ...data, externalId: item.id } }); updated++; }
        else { await tx.project.create({ data: { ...data, profileId, platform: "FREELANCEHUNT", externalId: item.id, dedupeKey: key, skillBranchId: input.skillBranchId } }); imported++; }
      }
    }
    return { status: "synced", imported, updated, hasMore: Boolean(next) };
  });
}

const activeSyncs = new WeakSet<PrismaClient>();
export async function syncFreelancehunt(db: PrismaClient, input: z.infer<typeof syncSchema>, requestFetch: typeof fetch = fetch, token = process.env.FREELANCEHUNT_API_TOKEN?.trim()) {
  if (activeSyncs.has(db)) throw new HttpError(409, "Синхронизация уже выполняется");
  activeSyncs.add(db);
  try { return await performSync(db, input, requestFetch, token); }
  finally { activeSyncs.delete(db); }
}
