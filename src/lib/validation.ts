import { z } from "zod";
import { Platform, ProjectStatus, ContentLanguage, BudgetType } from "../generated/prisma/enums";
export const text = z.string().trim().min(1).max(50000);
export const url = z.url().refine(v => ["https:", "http:"].includes(new URL(v).protocol));
export const pasteSchema = z.object({ rawText: text, title: text.max(300).optional(), sourceUrl: url.nullable().optional(), platform: z.enum(Platform), skillBranchId: text, language: z.enum(ContentLanguage).default("UNKNOWN"), budgetType: z.enum(BudgetType).default("UNKNOWN"), budgetMinMinor: z.number().int().min(0).max(2147483647).nullable().optional(), budgetMaxMinor: z.number().int().min(0).max(2147483647).nullable().optional(), currency: z.string().regex(/^[A-Z]{3}$/).nullable().optional() }).strict().refine(v => v.budgetMinMinor == null || v.budgetMaxMinor == null || v.budgetMinMinor <= v.budgetMaxMinor, "Неверный диапазон бюджета");
export const statusSchema = z.object({ status: z.enum(ProjectStatus), confirmed: z.boolean().optional(), finalProposal: text.optional() }).strict();
export const reviewSchema = z.object({ score: z.number().int().min(1).max(10), summary: text, redFlags: z.array(z.object({ severity: z.enum(["LOW","MEDIUM","HIGH"]), evidence: text, reason: text })).max(30).default([]), recommendedCaseId: text.nullable().optional() }).strict();
export const roleSchema = z.enum(["scout","strategist","developer","loot"]);
export const resultSchema = z.object({ result: text }).strict();
export const noteSchema = z.object({ eventId: z.string().uuid(), text: text }).strict();
export const caseSchema = z.object({ title: text.max(300), summary: text, problem: text, solution: text, stack: z.array(text.max(100)).max(50), outcome: text, skillBranchId: text, durationDays: z.number().int().min(0).nullable().optional(), repositoryUrl: url.nullable().optional(), demoUrl: url.nullable().optional(), isSample: z.boolean().optional() }).strict();
export const xpQuerySchema = z.object({
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  skillBranchId: z.string().min(1).optional(),
});
export const checklistSchema = z.array(z.object({ id: z.string().min(1), label: z.string().min(1), done: z.boolean(), optional: z.boolean().optional() }).strict());
export const gearSlugSchema = z.string().regex(/^[a-z0-9-]{1,60}$/);
export const gearPatchSchema = z.object({ checklist: z.array(z.object({ id: z.string().min(1).max(60), done: z.boolean() }).strict()).min(1).max(20).optional(), savedProfileUrl: url.max(500).nullable().optional() }).strict().refine(v => v.checklist !== undefined || v.savedProfileUrl !== undefined, "Нечего сохранять");
export const gearPromptSchema = z.object({ mode: z.enum(["web","api"]).default("web") }).strict();
export const repoImportSchema = z.object({ skillBranchId: z.string().min(1).optional() }).strict();
export const profileSchema = z.object({ displayName: text.max(100).optional(), positioning: text.optional(), tools: z.array(text.max(100)).max(100).optional(), languages: z.array(z.enum(["RU","UK","EN"])).min(1).optional(), timeZone: z.string().refine(v => { try { new Intl.DateTimeFormat("en", { timeZone: v }); return true; } catch { return false; } }).optional(), aiMode: z.enum(["WEB","API"]).optional(), aiProvider: z.enum(["OPENAI_COMPATIBLE","ANTHROPIC","OLLAMA"]).optional(), autoSync: z.boolean().optional(), skillFilters: z.array(text.max(100)).max(100).optional() }).strict();
