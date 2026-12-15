import type { Progress, XpEntry } from "./api";

export interface XpGain {
  total: number;
  questBonuses: { title: string; rewardXp: number }[];
  levelUp: number | null;
}

/** Разница двух снимков прогресса: сколько XP пришло и какие дейлики закрылись этим действием. */
export function describeGain(before: Progress | null, after: Progress): XpGain {
  const completedBefore = new Set(before?.quests.filter((quest) => quest.completedAt).map((quest) => quest.id));
  const questBonuses = after.quests
    .filter((quest) => quest.completedAt && !completedBefore.has(quest.id))
    .map((quest) => ({ title: quest.title, rewardXp: quest.rewardXp }));
  return {
    total: before ? Math.max(0, after.xp - before.xp) : 0,
    questBonuses,
    levelUp: before && after.level > before.level ? after.level : null,
  };
}

export function gainMessage(action: string, gain: XpGain, isSample = false): string {
  if (gain.total <= 0) return isSample ? `${action} · учебный пример, без XP` : action;
  const parts = [`${action} · +${gain.total} XP`];
  for (const bonus of gain.questBonuses) parts.push(`дейлик «${bonus.title}» закрыт (+${bonus.rewardXp} XP включено)`);
  if (gain.levelUp) parts.push(`новый уровень ${gain.levelUp}!`);
  return parts.join(" · ");
}

export const XP_ACTION_LABELS: Record<XpEntry["action"], string> = {
  PROJECT_REVIEWED: "Разбор заказа",
  PROPOSAL_SENT: "Отклик отправлен вручную",
  CLIENT_DIALOGUE: "Диалог с клиентом",
  MILESTONE_COMPLETED: "Этап проекта закрыт",
  PROJECT_COMPLETED: "Квест выполнен",
  PORTFOLIO_CASE_ADDED: "Реальный кейс в Арсенале",
  NOTE_ADDED: "Заметка к проекту",
  DAILY_QUEST_COMPLETED: "Ежедневный квест",
  GEAR_EQUIPPED: "Снаряжение надето",
};