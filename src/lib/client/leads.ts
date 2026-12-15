import type { Lead } from "./api";

export type Status = Lead["status"];
export type Role = "scout" | "strategist" | "developer" | "loot";

export const STATUSES: Record<Status, string> = {
  NEW: "Новый · Triage",
  PROPOSAL_SENT: "Отклик отправлен",
  DISCUSSION: "Диалог",
  IN_PROGRESS: "В работе · Boss Fight",
  COMPLETED: "Выполнен",
  ARCHIVED: "Архив",
};

export const STATUS_ORDER = Object.keys(STATUSES) as Status[];

export const PLATFORMS = ["TELEGRAM", "FREELANCEHUNT", "UPWORK", "FIVERR", "REDDIT", "OTHER"] as const satisfies readonly Lead["platform"][];

export const ROLES: { id: Role; title: string; caption: string }[] = [
  { id: "scout", title: "Скаут", caption: "Отделить возможность от шума" },
  { id: "strategist", title: "Стратег", caption: "Короткий отклик. Точные вопросы." },
  { id: "developer", title: "Разработчик", caption: "Превратить задачу в план реализации" },
  { id: "loot", title: "Авто-лут", caption: "Превратить результат в следующий кейс" },
];

const HOT_WINDOW_MS = 30 * 60_000;

export function isHot(lead: Pick<Lead, "sourcePublishedAt">, now: number): boolean {
  if (!lead.sourcePublishedAt) return false;
  const age = now - new Date(lead.sourcePublishedAt).getTime();
  return age >= 0 && age < HOT_WINDOW_MS;
}

export function formatMoney(minor: number, currency: string | null): string {
  try {
    return new Intl.NumberFormat("ru", { style: "currency", currency: currency || "USD", maximumFractionDigits: 2 }).format(minor / 100);
  } catch {
    return `${minor / 100} ${currency ?? ""}`.trim();
  }
}

export function budget(lead: Pick<Lead, "budgetMinMinor" | "budgetMaxMinor" | "currency" | "budgetType">): string {
  const { budgetMinMinor: min, budgetMaxMinor: max, currency } = lead;
  if (min === null && max === null) return "Бюджет обсуждается";
  let amount: string;
  if (min === null) amount = `до ${formatMoney(max!, currency)}`;
  else if (max === null || max === min) amount = formatMoney(min, currency);
  else amount = `${formatMoney(min, currency)} — ${formatMoney(max, currency)}`;
  return lead.budgetType === "HOURLY" ? `${amount} / час` : amount;
}

export function initialDrafts(lead: Lead): Record<Role, string> {
  const scout = lead.scoutScore === null
    ? ""
    : JSON.stringify({
        score: lead.scoutScore,
        summary: lead.scoutSummary,
        redFlags: lead.scoutRedFlags,
        recommendedCaseId: lead.recommendedCaseId,
      }, null, 2);
  return {
    scout,
    strategist: lead.proposalDraft || lead.finalProposal,
    developer: lead.developerPlan,
    loot: lead.portfolioDraft,
  };
}

/** Повторяет серверные правила переходов из `changeStatus`. */
export function allowedStatus(from: Status, to: Status): boolean {
  if (from === to || to === "ARCHIVED") return true;
  if (from === "ARCHIVED") return to === "NEW" || to === "IN_PROGRESS";
  if (to === "IN_PROGRESS") return true;
  return STATUS_ORDER.indexOf(to) <= STATUS_ORDER.indexOf(from) + 1;
}

/** Подтверждение отклика имеет смысл только до первого контакта с клиентом. */
export function canConfirmProposal(lead: Pick<Lead, "status" | "proposalSentAt">): boolean {
  return lead.proposalSentAt === null && lead.status === "NEW";
}
