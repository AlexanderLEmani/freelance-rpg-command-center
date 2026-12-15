import { DailyQuestType, XpAction } from "../generated/prisma/enums";

export const LOCAL_PROFILE_ID = "local-user";

export const ACTION_XP = {
  PROJECT_REVIEWED: 10,
  PROPOSAL_SENT: 25,
  CLIENT_DIALOGUE: 60,
  MILESTONE_COMPLETED: 50,
  PROJECT_COMPLETED: 300,
  PORTFOLIO_CASE_ADDED: 50,
  NOTE_ADDED: 10,
} as const satisfies Record<Exclude<XpAction, "DAILY_QUEST_COMPLETED" | "GEAR_EQUIPPED">, number>;

export interface QuestDefinition {
  type: DailyQuestType;
  title: string;
  description: string;
  target: number;
  rewardXp: number;
}

export const DAILY_QUESTS = [
  {
    type: "SCOUT",
    title: "Разведка",
    description: "Разобрать и сохранить оценку пяти новых заказов.",
    target: 5,
    rewardXp: 30,
  },
  {
    type: "SNIPER",
    title: "Снайпер",
    description: "Вручную отправить три прицельных отклика с релевантными реальными кейсами.",
    target: 3,
    rewardXp: 50,
  },
  {
    type: "FORGE",
    title: "Кузница",
    description: "Добавить содержательную заметку, демо-кейс или закрыть этап проекта.",
    target: 1,
    rewardXp: 20,
  },
] as const satisfies readonly QuestDefinition[];
