import { z } from "zod";
import type { PrismaClient } from "../../generated/prisma/client";
import type { SkillKey } from "../../generated/prisma/enums";
import { gearView, repoView, tickChecklist } from "../gear/service";
import { GITHUB_USERNAME_PATTERN, gearSummary } from "../gear/rules";
import { LOCAL_PROFILE_ID as profileId } from "../game-rules";
import { HttpError } from "../http";
import { awardRealCase, branch } from "../projects/service";
import { ensureQuests, progressSnapshot, transaction } from "../rpg/engine";
import type { repoImportSchema } from "../validation";

const GITHUB_API = "https://api.github.com";
const PER_PAGE = 15;
const INT_MAX = 2147483647;

export const githubUsernameSchema = z.string().trim().regex(new RegExp(`^${GITHUB_USERNAME_PATTERN}$`), "Некорректный никнейм GitHub");
export const githubSyncSchema = z.object({ username: githubUsernameSchema }).strict();

const repoSchema = z.object({
  id: z.number().int().positive().max(INT_MAX),
  name: z.string().min(1),
  full_name: z.string().min(1),
  description: z.string().nullable(),
  html_url: z.string().startsWith("https://github.com/"),
  homepage: z.string().nullable().optional(),
  language: z.string().nullable(),
  stargazers_count: z.number().int().nonnegative(),
  pushed_at: z.string().nullable(),
  updated_at: z.string(),
  fork: z.boolean(),
  owner: z.object({ login: z.string() }),
});
export const reposResponseSchema = z.array(repoSchema);

function publicUrl(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    return ["https:", "http:"].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function date(value: string | null | undefined): Date | null {
  const parsed = value ? new Date(value) : null;
  return parsed && Number.isFinite(parsed.getTime()) ? parsed : null;
}

function rateLimitMessage(response: Response, token: string | undefined): string {
  const reset = Number(response.headers.get("x-ratelimit-reset"));
  const at = Number.isFinite(reset) && reset > 0 ? ` после ${new Date(reset * 1000).toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit" })}` : " позже";
  return `Лимит запросов GitHub API исчерпан — повторите синхронизацию${at}.${token ? "" : " GITHUB_TOKEN в .env поднимает лимит."}`;
}

async function fetchRepos(username: string, requestFetch: typeof fetch, token: string | undefined) {
  const url = `${GITHUB_API}/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=${PER_PAGE}`;
  let response: Response;
  try {
    response = await requestFetch(url, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "freelance-rpg-command-center",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: AbortSignal.timeout(15000),
      redirect: "error",
      cache: "no-store",
    });
  } catch {
    throw new HttpError(502, "GitHub недоступен или не ответил вовремя");
  }
  if (response.status === 404) throw new HttpError(404, `Пользователь GitHub «${username}» не найден`);
  if (response.status === 401) throw new HttpError(502, "GitHub отклонил GITHUB_TOKEN — проверьте токен в .env");
  // Публичный эндпоинт отвечает 403 (или 429) при исчерпанном лимите запросов.
  if (response.status === 403 || response.status === 429) throw new HttpError(429, rateLimitMessage(response, token));
  if (!response.ok) throw new HttpError(502, `GitHub: HTTP ${response.status}`);
  const parsed = reposResponseSchema.safeParse(await response.json());
  if (!parsed.success) throw new HttpError(502, "Неожиданный формат ответа GitHub");
  return parsed.data;
}

async function performSync(db: PrismaClient, input: z.infer<typeof githubSyncSchema>, requestFetch: typeof fetch, token: string | undefined, now: Date) {
  const fetched = await fetchRepos(input.username, requestFetch, token);
  const own = fetched.filter((repo) => !repo.fork);
  const login = fetched[0]?.owner.login ?? input.username;
  return transaction(db, async (tx) => {
    await tx.userProfile.update({ where: { id: profileId }, data: { githubUsername: login } });
    let created = 0, updated = 0;
    for (const repo of own) {
      const data = {
        name: repo.name,
        fullName: repo.full_name,
        description: repo.description?.trim() || null,
        htmlUrl: repo.html_url,
        homepage: publicUrl(repo.homepage),
        language: repo.language,
        stargazersCount: repo.stargazers_count,
        // У пустого репозитория pushed_at = null; тогда берём время последнего изменения.
        pushedAt: date(repo.pushed_at) ?? date(repo.updated_at) ?? now,
        syncedAt: now,
      };
      const where = { profileId_githubId: { profileId, githubId: repo.id } };
      if (await tx.githubRepo.findUnique({ where })) { await tx.githubRepo.update({ where, data }); updated++; }
      else { await tx.githubRepo.create({ data: { ...data, profileId, githubId: repo.id } }); created++; }
    }
    // Кэш отражает свежую выдачу; импортированные в Арсенал репозитории остаются со ссылкой на кейс.
    const { count: removed } = await tx.githubRepo.deleteMany({ where: { profileId, importedCaseId: null, githubId: { notIn: own.map((repo) => repo.id) } } });
    const weapon = await tickChecklist(tx, "github-forge", "sync");
    const repos = await tx.githubRepo.findMany({ where: { profileId }, orderBy: { pushedAt: "desc" } });
    const items = (await tx.gearItem.findMany({ where: { profileId } })).map(gearView);
    return {
      githubUsername: login,
      fetched: fetched.length,
      skippedForks: fetched.length - own.length,
      created,
      updated,
      removed,
      repos: repos.map(repoView),
      item: weapon,
      summary: gearSummary(items),
    };
  });
}

const activeSyncs = new WeakSet<PrismaClient>();
export async function syncGithub(db: PrismaClient, input: z.infer<typeof githubSyncSchema>, requestFetch: typeof fetch = fetch, token = process.env.GITHUB_TOKEN?.trim() || undefined, now = new Date()) {
  if (activeSyncs.has(db)) throw new HttpError(409, "Синхронизация GitHub уже выполняется");
  activeSyncs.add(db);
  try { return await performSync(db, input, requestFetch, token, now); }
  finally { activeSyncs.delete(db); }
}

export function guessSkillKey(repo: { name: string; description: string | null; language: string | null }): SkillKey {
  const text = `${repo.name} ${repo.description ?? ""} ${repo.language ?? ""}`.toLowerCase();
  if (/bot|telegram|grammy|aiogram|llm|gpt|agent|бот/.test(text)) return "BOTS";
  if (/pars|scrap|crawl|n8n|automat|sheets|cron|etl|rss|парс|автомат/.test(text)) return "AUTOMATION";
  return "WEB";
}

function humanize(name: string): string {
  const words = name.replace(/[-_.]+/g, " ").trim();
  return words ? words[0]!.toUpperCase() + words.slice(1) : name;
}

/**
 * Репозиторий → реальный кейс Арсенала. Идентификатор кейса детерминирован (github-<githubId>),
 * поэтому XP-ключ portfolio-added:<id> совпадает и после удаления кейса с повторным импортом.
 */
export async function importRepo(db: PrismaClient, id: string, input: z.infer<typeof repoImportSchema>, now = new Date()) {
  return transaction(db, async (tx) => {
    await ensureQuests(tx, now);
    const repo = await tx.githubRepo.findFirstOrThrow({ where: { id, profileId } });
    if (repo.importedCaseId) throw new HttpError(409, "Этот репозиторий уже в Арсенале");
    const branchId = input.skillBranchId
      ? (await branch(tx, input.skillBranchId)).id
      : (await tx.skillBranch.findUniqueOrThrow({ where: { profileId_key: { profileId, key: guessSkillKey(repo) } } })).id;
    const caseId = `github-${repo.githubId}`;
    const portfolioCase = (await tx.portfolioCase.findFirst({ where: { id: caseId, profileId } })) ?? await tx.portfolioCase.create({
      data: {
        id: caseId,
        profileId,
        skillBranchId: branchId,
        title: humanize(repo.name),
        summary: repo.description ?? `Публичный репозиторий ${repo.fullName} на GitHub.`,
        problem: `Импортировано из GitHub (${repo.fullName}). [Заполните: какую задачу клиента или пользователя решает проект.]`,
        solution: repo.description ? `${repo.description} [Дополните: ключевые шаги решения.]` : "[Заполните: как устроено решение и какие шаги оно автоматизирует.]",
        stack: repo.language ? [repo.language] : [],
        outcome: repo.homepage ? `Есть публичное демо: ${repo.homepage}. [Дополните: наблюдаемый результат.]` : "[Заполните: что работает в демо или README.]",
        repositoryUrl: repo.htmlUrl,
        demoUrl: repo.homepage,
        isSample: false,
        createdAt: now,
      },
    });
    const linked = await tx.githubRepo.update({ where: { id: repo.id }, data: { importedCaseId: portfolioCase.id } });
    await awardRealCase(tx, portfolioCase, now);
    return { portfolioCase, repo: repoView(linked), progress: await progressSnapshot(tx, now) };
  });
}
