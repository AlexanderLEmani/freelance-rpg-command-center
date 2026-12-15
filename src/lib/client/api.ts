import type { PortfolioCase, Project, UserProfile, XpLog } from "@/generated/prisma/client";
import type { progressSnapshot } from "@/lib/rpg/engine";
import type { equipGear, getGear, updateGear } from "@/lib/gear/service";
import type { importRepo, syncGithub } from "@/lib/github/sync";
import type { BuiltGearPrompt } from "@/lib/gear/prompts";

/** Форма Prisma-записи после JSON-сериализации: Date превращается в ISO-строку. */
export type JsonDate<T> = T extends Date
  ? string
  : T extends Array<infer U>
    ? JsonDate<U>[]
    : T extends object
      ? { [K in keyof T]: JsonDate<T[K]> }
      : T;

export type Lead = JsonDate<Project>;
export type Progress = JsonDate<Awaited<ReturnType<typeof progressSnapshot>>>;
export type Branch = Progress["branches"][number];
export type Quest = Progress["quests"][number];
export type Profile = JsonDate<UserProfile>;
export type ProfileWithProgress = Profile & { progress: Progress };
export type Case = JsonDate<PortfolioCase>;
export type XpEntry = JsonDate<XpLog> & { project: { id: string; title: string } | null };

export type ActionResult = { project: Lead; progress?: Progress; duplicate?: boolean };
export type CaseResult = { portfolioCase: Case; progress: Progress };
export type SyncResult = {
  status: "synced" | "not_configured";
  message?: string;
  imported: number;
  updated: number;
  hasMore?: boolean;
};

export type GearData = JsonDate<Awaited<ReturnType<typeof getGear>>>;
export type Gear = GearData["items"][number];
export type GearSummary = GearData["summary"];
export type Repo = GearData["repos"][number];
export type GearPatchResult = JsonDate<Awaited<ReturnType<typeof updateGear>>>;
export type EquipResult = JsonDate<Awaited<ReturnType<typeof equipGear>>>;
export type GithubSyncResult = JsonDate<Awaited<ReturnType<typeof syncGithub>>>;
export type RepoImportResult = JsonDate<Awaited<ReturnType<typeof importRepo>>>;
export type GearPrompt = BuiltGearPrompt & { output?: string };

type Envelope<T> = { data?: T; error?: string; issues?: { message: string }[] };

export async function api<T>(path: string, method = "GET", data?: unknown): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method,
    cache: "no-store",
    headers: data === undefined ? {} : { "Content-Type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  let result: Envelope<T>;
  try {
    result = (await response.json()) as Envelope<T>;
  } catch {
    throw new Error(`Сервер вернул некорректный ответ (HTTP ${response.status})`);
  }
  if (!response.ok || result.data === undefined) {
    const reason = result.error || `Ошибка HTTP ${response.status}`;
    throw new Error([reason, result.issues?.[0]?.message].filter(Boolean).join(": "));
  }
  return result.data;
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

const PAGE_SIZE = 100;

export async function loadLeads(): Promise<Lead[]> {
  const leads: Lead[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const batch = await api<Lead[]>(`projects?offset=${offset}`);
    leads.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return [...new Map(leads.map((lead) => [lead.id, lead])).values()];
}

export function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}
