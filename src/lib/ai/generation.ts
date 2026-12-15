import { z } from "zod";
import type { PrismaClient, UserProfile } from "../../generated/prisma/client";
import { buildPrompt, createPromptContext, type BuiltPrompt, type PromptRole } from "../prompts";
import { LOCAL_PROFILE_ID as profileId } from "../game-rules";
import { HttpError } from "../http";
import { reviewSchema } from "../validation";
import { project } from "../projects/service";
export async function promptFor(db: PrismaClient, id: string, role: PromptRole) {
  const [p, profile, portfolioCases] = await Promise.all([project(db,id), db.userProfile.findUniqueOrThrow({ where: { id: profileId } }), db.portfolioCase.findMany({ where: { profileId } })]);
  return buildPrompt(role,createPromptContext({ project: p, profile, portfolioCases }));
}
export async function saveResult(db: PrismaClient, id: string, role: PromptRole, result: string) {
  await project(db,id);
  if (role === "scout") {
    let raw: unknown; try { raw = JSON.parse(result); } catch { throw new HttpError(422,"Скаут должен вернуть JSON"); }
    const parsed = reviewSchema.safeParse(raw && typeof raw === "object" ? { score: Reflect.get(raw,"score"), summary: Reflect.get(raw,"summary"), redFlags: Reflect.get(raw,"redFlags"), recommendedCaseId: Reflect.get(raw,"recommendedCaseId") } : raw);
    if (!parsed.success) throw new HttpError(422,"Некорректная оценка скаута");
    const v = parsed.data;
    if (v.recommendedCaseId) await db.portfolioCase.findFirstOrThrow({ where: { id: v.recommendedCaseId, profileId, isSample: false } });
    return db.project.update({ where: { id }, data: { scoutScore: v.score, scoutSummary: v.summary, scoutRedFlags: v.redFlags, recommendedCaseId: v.recommendedCaseId } });
  }
  const field = { strategist: "proposalDraft", developer: "developerPlan", loot: "portfolioDraft" } as const;
  return db.project.update({ where: { id }, data: { [field[role]]: result } });
}
export async function generate(db: PrismaClient, id: string, role: PromptRole, requestFetch: typeof fetch = fetch) {
  const profile = await db.userProfile.findUniqueOrThrow({ where: { id: profileId } });
  if (profile.aiMode !== "API") throw new HttpError(409,"Включите режим API в профиле; сейчас выбран WEB");
  return saveResult(db,id,role,await complete(profile,await promptFor(db,id,role),requestFetch));
}
/** Один вызов выбранного провайдера; возвращает проверенный текст ответа. */
export async function complete(profile: Pick<UserProfile,"aiMode"|"aiProvider">, prompt: Pick<BuiltPrompt,"system"|"user"|"messages">, requestFetch: typeof fetch = fetch): Promise<string> {
  if (profile.aiMode !== "API") throw new HttpError(409,"Включите режим API в профиле; сейчас выбран WEB");
  const provider = profile.aiProvider;
  const prefix = provider === "ANTHROPIC" ? "ANTHROPIC" : provider === "OLLAMA" ? "OLLAMA" : "OPENAI";
  const model = process.env[`${prefix}_MODEL`]?.trim();
  const key = process.env[`${prefix}_API_KEY`]?.trim();
  if (!model || (provider !== "OLLAMA" && !key)) throw new HttpError(503,`Настройте ${prefix}_MODEL и ключ провайдера в .env`);
  const base = provider === "ANTHROPIC" ? "https://api.anthropic.com/v1" : process.env[`${prefix}_BASE_URL`] || (provider === "OLLAMA" ? "http://127.0.0.1:11434" : "https://api.openai.com/v1");
  const endpoint = `${base.replace(/\/$/,"")}${provider === "ANTHROPIC" ? "/messages" : provider === "OLLAMA" ? "/api/chat" : "/chat/completions"}`;
  let response: Response;
  try { response = await requestFetch(endpoint,{ method: "POST", redirect: "error", signal: AbortSignal.timeout(60000), headers: { "Content-Type": "application/json", ...(provider === "ANTHROPIC" ? { "x-api-key": key!, "anthropic-version": "2023-06-01" } : provider === "OLLAMA" ? {} : { Authorization: `Bearer ${key}` }) }, body: JSON.stringify(provider === "ANTHROPIC" ? { model, max_tokens: 4096, system: prompt.system, messages: [{ role: "user", content: prompt.user }] } : { model, messages: prompt.messages, stream: false }) }); } catch { throw new HttpError(502,"Провайдер недоступен или истекло время ожидания"); }
  if (!response.ok) throw new HttpError(502,`Провайдер вернул HTTP ${response.status}`);
  const raw: unknown = await response.json();
  const output = provider === "ANTHROPIC" ? z.object({ content: z.array(z.object({ type: z.string(), text: z.string().optional() })) }).parse(raw).content.filter(x => x.type === "text").map(x => x.text ?? "").join("\n") : provider === "OLLAMA" ? z.object({ message: z.object({ content: z.string() }) }).parse(raw).message.content : z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) }).parse(raw).choices[0]!.message.content;
  if (!output.trim() || output.length > 50000) throw new HttpError(502,"Некорректная длина ответа");
  return output;
}
