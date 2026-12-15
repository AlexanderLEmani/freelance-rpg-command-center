import "dotenv/config";
import { pathToFileURL } from "node:url";
import type { Prisma, PrismaClient } from "../src/generated/prisma/client";
import { createPrismaClient } from "../src/lib/db";
import { DAILY_QUESTS, LOCAL_PROFILE_ID } from "../src/lib/game-rules";
import { ensureGear } from "../src/lib/gear/service";
import { localDay } from "../src/lib/local-day";

const BRANCHES = [
  {
    id: "skill-automation",
    key: "AUTOMATION",
    name: "Парсинг и автоматизация",
    description: "Сбор разрешённых данных, интеграции, n8n и Make.",
    icon: "Workflow",
    color: "#22d3ee",
    sortOrder: 0,
  },
  {
    id: "skill-bots",
    key: "BOTS",
    name: "Telegram-боты и LLM-агенты",
    description: "Боты, сценарии диалогов и инструменты на основе LLM.",
    icon: "Bot",
    color: "#a78bfa",
    sortOrder: 1,
  },
  {
    id: "skill-web",
    key: "WEB",
    name: "Веб-прототипы и MVP",
    description: "Проверка продуктовых гипотез через небольшие рабочие приложения.",
    icon: "PanelsTopLeft",
    color: "#34d399",
    sortOrder: 2,
  },
  {
    id: "skill-communication",
    key: "COMMUNICATION",
    name: "Переговоры и упаковка",
    description: "Точные вопросы, понятные отклики и честные кейсы.",
    icon: "MessagesSquare",
    color: "#fbbf24",
    sortOrder: 3,
  },
] satisfies Prisma.SkillBranchCreateManyInput[];

const PORTFOLIO_CASES = [
  {
    id: "sample-case-telegram",
    skillBranchId: "skill-bots",
    title: "Telegram-бот для заявок сервисной мастерской",
    summary: "Учебный пример: бот собирает заявку и передаёт её администратору.",
    problem: "Заявки приходят в личные сообщения; адрес, модель устройства и время визита теряются.",
    solution: "Сценарий с выбором услуги, проверкой телефона, записью в Google Sheets и уведомлением администратора. Повторная отправка не создаёт дубликат.",
    stack: ["TypeScript", "grammY", "Google Sheets API", "SQLite"],
    outcome: "Пример сценария для будущего демо: одна заявка появляется в таблице и в чате администратора. Реальная реализация и метрики не подтверждены.",
    durationDays: null,
    repositoryUrl: null,
    demoUrl: null,
    isSample: true,
  },
  {
    id: "sample-case-automation",
    skillBranchId: "skill-automation",
    title: "Мониторинг каталога через API и n8n",
    summary: "Учебный пример: изменения доступного каталога попадают в таблицу и Telegram.",
    problem: "Менеджер вручную сверяет остатки и цены в предоставленном поставщиком API.",
    solution: "Периодический запрос к API, нормализация SKU, сравнение с предыдущим снимком, уведомление только об изменениях. Повторы с задержкой при 429 и журнал ошибок.",
    stack: ["n8n", "JavaScript", "REST API", "Google Sheets", "Telegram Bot API"],
    outcome: "Пример результата для демонстрации: список изменившихся товаров без повторных уведомлений. Реальный клиентский эффект не измерялся.",
    durationDays: null,
    repositoryUrl: null,
    demoUrl: null,
    isSample: true,
  },
  {
    id: "sample-case-web",
    skillBranchId: "skill-web",
    title: "MVP панели записи для небольшой студии",
    summary: "Учебный пример: форма заявки и рабочий список записей администратора.",
    problem: "Записи из формы и мессенджеров приходится вручную переносить в несколько таблиц.",
    solution: "Next.js-приложение с формой заявки, валидацией контактов, защищённой панелью администратора, статусами и CSV-экспортом. Уточнение часового пояса при бронировании.",
    stack: ["Next.js", "TypeScript", "Tailwind CSS", "Prisma", "SQLite"],
    outcome: "Пример критериев демо: заявка сохраняется, появляется у администратора и выгружается в CSV. Рабочая ссылка и результаты реального запуска отсутствуют.",
    durationDays: null,
    repositoryUrl: null,
    demoUrl: null,
    isSample: true,
  },
] satisfies Prisma.PortfolioCaseCreateManyInput[];

function sampleProjects(now: Date): Prisma.ProjectCreateManyInput[] {
  const telegramText = `Потрібен Telegram-бот для сервісної майстерні.
Клієнт обирає послугу, вказує модель пристрою, телефон і бажаний час.
Заявка має потрапляти в Google Sheets, адміністратор отримує повідомлення в Telegram.
Потрібні кнопка скасування, перевірка телефону та захист від дублювання заявки.
Бюджет: 9 000 грн за першу версію. Термін: до 5 робочих днів після узгодження.
Тексти та доступ до таблиці надамо. Оплата через сейф, етапи обговоримо.`;

  const webText = `Build a small booking-request dashboard for a local fitness studio.
We need a public form (name, email, preferred class and time), an admin login,
a filterable list of requests, status changes and CSV export.
No payments or calendar integrations in v1. Mobile layout is required.
Please use a stack that is easy to hand over. We have a rough Figma layout.
Fixed budget: $450. Target delivery: 7–10 days after agreeing acceptance criteria.
Please explain how you would prevent duplicate submissions and handle time zones.`;

  const scrapingText = `[TASK] Need a scraper for 10,000 online stores — $20 total.
Collect every product, price and contact email every hour. Must work on any website,
including sites with login and CAPTCHA. Need it tomorrow and unlimited changes.
Build the whole thing first so I can test it; payment only if I like the result.
I do not have a list of stores or API access yet.`;

  return [
    {
      id: "sample-project-freelancehunt",
      platform: "FREELANCEHUNT",
      externalId: "seed-telegram-001",
      dedupeKey: "sample:freelancehunt:telegram-001",
      sourceUrl: null,
      title: "Telegram-бот для заявок сервісної майстерні",
      description: telegramText,
      rawText: telegramText,
      language: "UK",
      skillBranchId: "skill-bots",
      tags: ["Telegram", "TypeScript", "Google Sheets"],
      budgetType: "FIXED",
      budgetMinMinor: 900000,
      budgetMaxMinor: 900000,
      currency: "UAH",
      sourcePublishedAt: new Date(now.getTime() - 12 * 60_000),
      importedAt: now,
      recommendedCaseId: "sample-case-telegram",
      isSample: true,
    },
    {
      id: "sample-project-upwork",
      platform: "UPWORK",
      externalId: "seed-booking-001",
      dedupeKey: "sample:upwork:booking-001",
      sourceUrl: null,
      title: "Booking request dashboard — Next.js MVP",
      description: webText,
      rawText: webText,
      language: "EN",
      skillBranchId: "skill-web",
      tags: ["Next.js", "TypeScript", "Dashboard", "MVP"],
      budgetType: "FIXED",
      budgetMinMinor: 45000,
      budgetMaxMinor: 45000,
      currency: "USD",
      sourcePublishedAt: new Date(now.getTime() - 90 * 60_000),
      importedAt: now,
      recommendedCaseId: "sample-case-web",
      isSample: true,
    },
    {
      id: "sample-project-reddit",
      platform: "REDDIT",
      externalId: "seed-scraping-001",
      dedupeKey: "sample:reddit:scraping-001",
      sourceUrl: null,
      title: "[TASK] Scrape 10,000 stores by tomorrow — $20",
      description: scrapingText,
      rawText: scrapingText,
      language: "EN",
      skillBranchId: "skill-automation",
      tags: ["Scraping", "Automation"],
      budgetType: "FIXED",
      budgetMinMinor: 2000,
      budgetMaxMinor: 2000,
      currency: "USD",
      sourcePublishedAt: new Date(now.getTime() - 4 * 60 * 60_000),
      importedAt: now,
      recommendedCaseId: "sample-case-automation",
      isSample: true,
    },
  ];
}

/** Атомарный seed. Существующие записи и прогресс никогда не перезаписываются. */
export async function seedDatabase(prisma: PrismaClient, now = new Date()): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existingProfile = await tx.userProfile.findUnique({ where: { id: LOCAL_PROFILE_ID } });
    const profile = await tx.userProfile.upsert({
      where: { id: LOCAL_PROFILE_ID },
      update: {},
      create: {
        id: LOCAL_PROFILE_ID,
        displayName: "AI Product Builder",
        positioning: "Собираю Telegram-ботов, автоматизации и веб-MVP. Начинаю с небольшого проверяемого сценария, согласую критерии приёмки и передаю понятный код с инструкцией запуска.",
        tools: ["TypeScript", "JavaScript", "Python", "Next.js", "React", "Tailwind CSS", "Prisma", "SQLite", "grammY", "n8n", "Make", "REST API"],
        languages: ["RU", "UK", "EN"],
        timeZone: "Europe/Kyiv",
        aiMode: "WEB",
        autoSync: false,
      },
    });

    for (const branch of BRANCHES) {
      await tx.skillBranch.upsert({
        where: { profileId_key: { profileId: profile.id, key: branch.key } },
        update: {},
        create: { ...branch, profileId: profile.id },
      });
    }

    // Учебные данные создаются только при первом создании профиля.
    // Удалённые пользователем примеры не воскресают при npm run dev.
    if (!existingProfile) {
      for (const item of PORTFOLIO_CASES) {
        await tx.portfolioCase.create({ data: { ...item, profileId: profile.id } });
      }
      for (const project of sampleProjects(now)) {
        await tx.project.create({ data: { ...project, profileId: profile.id } });
      }
    }

    const day = localDay(now, profile.timeZone);
    for (const quest of DAILY_QUESTS) {
      await tx.dailyQuest.upsert({
        where: { profileId_day_type: { profileId: profile.id, day, type: quest.type } },
        update: {},
        create: { ...quest, profileId: profile.id, day, timeZone: profile.timeZone },
      });
    }
    // Шесть слотов снаряжения появляются и у профиля, созданного до шага 5; прогресс слотов не сбрасывается.
    await ensureGear(tx);
    // За загрузку учебных данных XP не начисляется; XpLog остаётся пустым.
  }, { timeout: 15_000 });
}

async function main(): Promise<void> {
  const prisma = createPrismaClient();
  try {
    await seedDatabase(prisma);
    const [projects, portfolioCases, skills, gearItems, xpEvents] = await Promise.all([
      prisma.project.count(),
      prisma.portfolioCase.count(),
      prisma.skillBranch.count(),
      prisma.gearItem.count(),
      prisma.xpLog.count(),
    ]);
    console.info("Seed готов:", { projects, portfolioCases, skills, gearItems, xpEvents });
  } finally {
    await prisma.$disconnect();
  }
}

const entrypoint = process.argv[1];
if (entrypoint && import.meta.url === pathToFileURL(entrypoint).href) {
  main().catch((error: unknown) => {
    console.error("Не удалось заполнить базу:", error);
    process.exitCode = 1;
  });
}
