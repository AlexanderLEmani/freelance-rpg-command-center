import type { GearSlot, SkillKey } from "../../generated/prisma/enums";

/** Чистые правила снаряжения: без доступа к базе, используются сервером и браузером. */
// type, а не interface: значение сохраняется в Prisma Json, которому нужна индексная сигнатура.
export type ChecklistItem = {
  id: string;
  label: string;
  done: boolean;
  optional?: boolean;
};

export interface GearDefinition {
  slug: string;
  slot: GearSlot;
  title: string;
  platform: string;
  platformUrl: string;
  description: string;
  xpReward: number;
  sortOrder: number;
  /** Ветка, в которую уходит XP за надетый слот. */
  skillKey: SkillKey;
  checklist: Omit<ChecklistItem, "done">[];
}

export const GEAR_DEFINITIONS = [
  {
    slug: "identity",
    slot: "HELMET",
    title: "Личность и Био",
    platform: "Арсенал",
    platformUrl: "/arsenal",
    description: "Позиционирование, стек и короткое био — основа всех остальных профилей. Один раз сформулируйте, кто вы и какой результат получает клиент, и дальше копируйте это на каждую площадку без переписывания с нуля.",
    xpReward: 50,
    sortOrder: 0,
    skillKey: "COMMUNICATION",
    checklist: [
      { id: "positioning", label: "Заполнить позиционирование и стек в Арсенале" },
      { id: "bio", label: "Сгенерировать короткое био на UK / RU / EN (помощник ниже)" },
      { id: "avatar", label: "Подготовить нормальный аватар: лицо крупно, нейтральный фон, одно фото для всех площадок" },
    ],
  },
  {
    slug: "github-forge",
    slot: "WEAPON",
    title: "Кузница GitHub",
    platform: "GitHub",
    platformUrl: "https://github.com/",
    description: "GitHub — ваше оружие: ссылка на живой код убеждает заказчика быстрее любых слов. Аккуратный профиль и README показывают, что вы доводите проекты до запускаемого состояния.",
    xpReward: 75,
    sortOrder: 1,
    skillKey: "WEB",
    checklist: [
      { id: "account", label: "Создать или очистить аккаунт GitHub: убрать мусорные репозитории и чужие форки" },
      { id: "readme", label: "Оформить профиль: имя, био, аватар и README профиля (репозиторий ник/ник)" },
      { id: "sync", label: "Указать никнейм ниже и синхронизировать репозитории" },
    ],
  },
  {
    slug: "telegram-showcase",
    slot: "SHIELD",
    title: "Витрина Telegram",
    platform: "Telegram",
    platformUrl: "https://web.telegram.org/",
    description: "Большинство заказчиков в UA-сегменте пишут в Telegram. Рабочий профиль и мини-канал «1 проект = 1 короткое видео» дают ссылку, которую не стыдно отправить в любом отклике.",
    xpReward: 50,
    sortOrder: 2,
    skillKey: "COMMUNICATION",
    checklist: [
      { id: "profile", label: "Оформить рабочий профиль: имя, описание, фото" },
      { id: "channel", label: "Создать личный мини-канал портфолио в формате «1 проект = 1 короткое видео»" },
      { id: "pinned", label: "Закрепить приветственный пост в канале" },
    ],
  },
  {
    slug: "freelancehunt-arena",
    slot: "ARMOR",
    title: "Арена Freelancehunt",
    platform: "Freelancehunt",
    platformUrl: "https://freelancehunt.com/",
    description: "Основная арена для первых заказов в гривне. Верифицированный профиль с внятным описанием повышает доверие к откликам, а API-токен включает автоматический «Радар» заказов.",
    xpReward: 100,
    sortOrder: 3,
    skillKey: "COMMUNICATION",
    checklist: [
      { id: "signup", label: "Зарегистрироваться на freelancehunt.com как фрилансер" },
      { id: "verify", label: "Пройти базовую верификацию" },
      { id: "about", label: "Вставить сгенерированное описание профиля" },
      { id: "token", label: "Выпустить API-токен для «Радара» (FREELANCEHUNT_API_TOKEN в .env)", optional: true },
    ],
  },
  {
    slug: "western-showcase",
    slot: "CLOAK",
    title: "Западная витрина (Fiverr / LinkedIn)",
    platform: "Fiverr / LinkedIn",
    platformUrl: "https://www.fiverr.com/start_selling",
    description: "Плащ открывает заказчиков в долларах. Достаточно одной площадки на выбор: гиг на Fiverr или профиль LinkedIn с английским био и первым постом.",
    xpReward: 100,
    sortOrder: 4,
    skillKey: "COMMUNICATION",
    checklist: [
      { id: "signup", label: "Зарегистрировать профиль на Fiverr или LinkedIn" },
      { id: "bio", label: "Заполнить английское био" },
      { id: "first", label: "Опубликовать 1 тестовый гиг или пост" },
    ],
  },
  {
    slug: "first-prototype",
    slot: "AMULET",
    title: "Первый боевой прототип",
    platform: "GitHub / Vercel",
    platformUrl: "https://vercel.com/new",
    description: "Один рабочий проект за вечер превращает профиль из обещаний в доказательство. Выберите микро-задачу, соберите её с ИИ, выложите и заберите в Арсенал как реальный кейс.",
    xpReward: 120,
    sortOrder: 5,
    skillKey: "WEB",
    checklist: [
      { id: "pick", label: "Выбрать 1 микро-задачу на вечер" },
      { id: "build", label: "Собрать рабочий прототип с ИИ" },
      { id: "ship", label: "Залить код на GitHub или задеплоить на Vercel" },
      { id: "video", label: "Записать 30-секундное видео" },
      { id: "loot", label: "Забрать проект в Арсенал" },
    ],
  },
] as const satisfies readonly GearDefinition[];

export const GEAR_SLOT_LABELS: Record<GearSlot, string> = {
  HELMET: "Шлем",
  WEAPON: "Оружие",
  SHIELD: "Щит",
  ARMOR: "Броня",
  CLOAK: "Плащ",
  AMULET: "Амулет",
};

export const MICRO_TASK_IDEAS = [
  { id: "price-parser", title: "Парсер цен в Google Таблицы", description: "Раз в день забирает цены 5–10 товаров из открытого источника или API и пишет их в таблицу с датой.", stack: "Python или n8n + Google Sheets API" },
  { id: "reminder-bot", title: "Telegram-бот напоминалка", description: "Команда /remind 18:00 Позвонить — бот присылает сообщение в нужное время, список и удаление напоминаний.", stack: "TypeScript + grammY + SQLite" },
  { id: "service-calculator", title: "Мини-калькулятор стоимости услуг", description: "Одностраничник: клиент выбирает опции, видит итоговую цену и отправляет заявку в Telegram.", stack: "Next.js + Tailwind CSS + Telegram Bot API" },
  { id: "rss-jobs", title: "Агрегатор RSS-вакансий", description: "Собирает 2–3 RSS-ленты с вакансиями, фильтрует по ключевым словам и присылает дайджест.", stack: "Node.js или n8n + RSS + Telegram" },
  { id: "file-converter-bot", title: "Бот-конвертер файлов", description: "Принимает картинку или документ и возвращает другой формат: PNG → WebP, DOCX → PDF, сжатие фото.", stack: "Python + aiogram + Pillow / LibreOffice" },
] as const;

// Правила GitHub: латиница, цифры и одиночные дефисы не по краям, до 39 символов.
export const GITHUB_USERNAME_PATTERN = "[A-Za-z\\d](?:[A-Za-z\\d]|-(?=[A-Za-z\\d])){0,38}";

export type GearState = "LOCKED" | "IN_PROGRESS" | "EQUIPPED";

export function checklistProgress(checklist: readonly ChecklistItem[]) {
  const required = checklist.filter((item) => !item.optional);
  return {
    done: checklist.filter((item) => item.done).length,
    total: checklist.length,
    requiredDone: required.filter((item) => item.done).length,
    requiredTotal: required.length,
  };
}

/** Надеть можно, когда отмечены все обязательные пункты; необязательные не блокируют. */
export function canEquip(checklist: readonly ChecklistItem[]): boolean {
  const { requiredDone, requiredTotal } = checklistProgress(checklist);
  return requiredDone === requiredTotal;
}

export function gearState(item: { equippedAt: unknown; checklist: readonly ChecklistItem[] }): GearState {
  if (item.equippedAt) return "EQUIPPED";
  return item.checklist.some((entry) => entry.done) ? "IN_PROGRESS" : "LOCKED";
}

export const GEAR_STAGES = [
  { id: "PACKING", label: "Сборы", minEquipped: 0 },
  { id: "READY", label: "Готов к выходу", minEquipped: 3 },
  { id: "FULL", label: "Полная экипировка", minEquipped: GEAR_DEFINITIONS.length },
] as const;

/**
 * Gear Score — процент готовности: надетый слот = 100 %, ненадетый — доля отмеченных
 * обязательных пунктов, но не больше 90 %, пока награда не забрана.
 */
export function gearSummary(items: readonly { equippedAt: unknown; checklist: readonly ChecklistItem[] }[]) {
  const total = GEAR_DEFINITIONS.length;
  const equipped = items.filter((item) => item.equippedAt).length;
  const points = items.reduce((sum, item) => {
    if (item.equippedAt) return sum + 1;
    const { requiredDone, requiredTotal } = checklistProgress(item.checklist);
    return sum + Math.min(0.9, requiredDone / Math.max(1, requiredTotal));
  }, 0);
  const stage = [...GEAR_STAGES].reverse().find((entry) => equipped >= entry.minEquipped) ?? GEAR_STAGES[0];
  return { equipped, total, gearScore: Math.round((points / total) * 100), stage: stage.id, stageLabel: stage.label };
}
