# HTTP API

Все обработчики работают в Node.js runtime с локальной SQLite. Ответ имеет форму
`{"data": ...}` или `{"error": "...", "issues": [...]}`. Все мутации принимают JSON, запрещают
cross-origin вызовы и проверяют поля Zod-схемами. Серверные ошибки не раскрывают ключи.
Неизвестная запись возвращает 404, конфликт — 409, некорректный ввод — 400.

## Реализованные модули

- `src/lib/validation.ts`: входы API и типы, выведенные из схем.
- `src/lib/http.ts`: обработка ошибок, проверка origin и JSON.
- `src/lib/rpg/engine.ts`: транзакции, журнал XP, дейлики, снимок прогресса.
- `src/lib/rpg/progression.ts`: уровни, очки веток и календарный стрик.
- `src/lib/projects/service.ts`: Quick-Paste, дедупликация, статусы, оценка, заметки,
  этапы и добавление реальных кейсов.
- `src/lib/ai/generation.ts`: общий контекст, сохранение результатов и три провайдера
  (`complete()` — один вызов провайдера, используется ролями и помощником экипировки).
- `src/lib/freelancehunt/sync.ts`: проверка ответов, пагинация, нормализация, синхронизация.
- `src/lib/gear/rules.ts`: шесть слотов, чек-листы, Gear Score и стадии (чистые функции,
  общие для сервера и браузера); `gear/service.ts` — слоты, автосохранение, надевание;
  `gear/prompts.ts` — промпты помощника заполнения.
- `src/lib/github/sync.ts`: публичный GitHub REST API, кэш репозиториев, импорт в Арсенал.

Вместо отдельных маленьких файлов из первоначального дерева связанные функции
объединены в эти модули. Все запланированные API-пути созданы.

## Прогрессия

`GET /api/progress`, `GET /api/skills`, `GET /api/daily-quests`.

`GET /api/xp` — журнал XP, новые события первыми; каждая запись содержит
`project: {id, title} | null`. Параметры: `offset` (по умолчанию 0), `limit` (1–200,
по умолчанию 100), `skillBranchId` — только события одной ветки.
Профиль: `GET /api/profile`, `PATCH /api/profile` (позиционирование, инструменты,
языки, часовой пояс, `aiMode`, `aiProvider`, `autoSync`, `skillFilters`).

Глобальный XP, уровень и очки ветки вычисляются из `XpLog` внутри транзакции и
возвращаются в `progress` после действия. Дублирующих изменяемых счётчиков в таблицах
нет, согласно архитектуре. Формула порога уровня L: `50*(L-1)*L`.

Награды: оценка +10, ручной отклик +25, диалог **+60**, этап +50, завершение +300,
заметка +10, реальный кейс +50, надетый слот снаряжения — `GearItem.xpReward` (50–120).
Ключи событий предотвращают повторное начисление.
`progress.gear = {equipped, total}` — индикатор «Снаряжение: X/6» в HUD.
Дейлики: 5 оценок/+30, 3 отправки с реальным кейсом/+50, 1 действие кузницы/+20.
Учебные заказы не дают XP. Копирование и генерация также не дают XP.

День определяется в часовом поясе профиля. Три новых квеста появляются при первом
запросе прогресса/профиля/дейликов, действии или открытии главной страницы после
полуночи. Перезапуск не нужен; при отсутствии запросов фоновый таймер не работает.
Состояние, XP-событие и прогресс/награды дейликов сохраняются одной транзакцией.

## Заказы

- `GET /api/projects`: последние 100 заказов, `?offset=100` для следующей страницы.
- `POST /api/projects/paste`: `rawText`, `platform`, `skillBranchId`; опционально
  `title`, `sourceUrl`, `language`, `budgetType`, `budgetMinMinor`, `budgetMaxMinor`, `currency`.
  Бюджет задаётся в минимальных единицах; неизвестные значения остаются пустыми.
  Платформы: FREELANCEHUNT, UPWORK, FIVERR, REDDIT, TELEGRAM, OTHER.
- `GET/PATCH/DELETE /api/projects/:id`: карточка; PATCH сохраняет title,
  finalProposal, proposalDraft, solutionNotes. Редактирование само по себе не даёт XP.
- `POST /api/projects/:id/review`: `score` 1–10, `summary`, `redFlags` и
  необязательный `recommendedCaseId`. Сохранение подтверждает разбор и даёт +10 XP.
- `POST /api/projects/:id/status`: `status`; для PROPOSAL_SENT обязательны
  `confirmed:true` и непустой `finalProposal` (в запросе либо ранее сохранённый).
- `POST /api/projects/:id/proposal`: те же поля подтверждения, статус задаётся сервером.
- `POST /api/projects/:id/notes` и `/milestones`: `eventId` (стабильный UUID) и `text`.
  Повторите тот же eventId при retry. Этапы разрешены только в IN_PROGRESS.

Статусы: NEW, PROPOSAL_SENT, DISCUSSION, IN_PROGRESS, COMPLETED, ARCHIVED.
Переход в IN_PROGRESS допускается после внешней договорённости без XP за пропущенные
действия. После архива разрешено восстановление в NEW или IN_PROGRESS.

Пример добавления **реального** заказа для проверки XP:

```bash
curl -s http://127.0.0.1:3000/api/projects/paste \
  -H 'Content-Type: application/json' \
  -d '{"rawText":"Нужен Telegram-бот записи клиентов","platform":"TELEGRAM","skillBranchId":"skill-bots"}'
```

Используйте `data.project.id` из ответа в последующих запросах. Например:

```bash
curl -s http://127.0.0.1:3000/api/projects/PROJECT_ID/review \
  -H 'Content-Type: application/json' \
  -d '{"score":8,"summary":"Понятный MVP и подходящий стек","redFlags":[]}'
```

## Промпты и API-генерация

`GET` или `POST /api/projects/:id/prompts/:role` возвращает актуальный `buildPrompt`
с `web`, `system`, `user`, `messages`. Роли: scout, strategist, developer, loot.
`PUT` на тот же URL принимает `{"result":"текст из веб-чата"}` и сохраняет результат.
Для scout `result` содержит JSON оценки; остальные роли сохраняют текст в
proposalDraft, developerPlan, portfolioDraft. XP за черновик не начисляется:
оценку подтверждают через `/review`, отправку — через `/proposal`.

`POST /api/projects/:id/generate/:role` вызывает выбранного провайдера и сохраняет
проверенный результат. В режиме WEB возвращается 409 без сетевого вызова.
Выберите `aiMode:"API"` через PATCH профиля и настройте `.env`:

- OPENAI_COMPATIBLE: OPENAI_API_KEY, OPENAI_MODEL, необязательный OPENAI_BASE_URL.
- ANTHROPIC: ANTHROPIC_API_KEY, ANTHROPIC_MODEL.
- OLLAMA: OLLAMA_MODEL, необязательный OLLAMA_BASE_URL.

При ошибке старый черновик сохраняется. Тайм-аут — 60 секунд. Вызов выполняется
в рамках HTTP-запроса, не в ненадёжном фоновом Promise. Платных вызовов при запуске нет.

## Арсенал

`GET/POST /api/portfolio`, `PATCH/DELETE /api/portfolio/:id`.
Создание требует title, summary, problem, solution, stack (массив), outcome,
skillBranchId. Опционально durationDays, repositoryUrl, demoUrl и `isSample`
(по умолчанию false). PATCH принимает любое подмножество этих полей.
POST и PATCH возвращают `{portfolioCase, progress}`.

Реальный кейс (`isSample:false`) даёт +50 XP один раз по ключу `portfolio-added:<id>`
и засчитывается в дейлик «Кузница». Снятие флага с учебного кейса начисляет эту награду,
повторные переключения и правки — нет. Учебные кейсы XP не дают, а Скаут не предлагает их
как подтверждение опыта.

`POST /api/projects/:id/portfolio` принимает те же поля и создаёт/обновляет один кейс
завершённого реального проекта; такой кейс всегда реальный, `isSample` игнорируется.

## Freelancehunt

`POST /api/integrations/freelancehunt/sync`:

```bash
curl -s http://127.0.0.1:3000/api/integrations/freelancehunt/sync \
  -H 'Content-Type: application/json' \
  -d '{"skillBranchId":"skill-bots","maxPages":3,"skills":[]}'
```

Без FREELANCEHUNT_API_TOKEN: HTTP 200 и `data.status="not_configured"` с объяснением.
С токеном: страницы API v2, локальный фильтр по IDs навыков, максимум 10 страниц,
дедупликация по внешнему ID и URL, сохранение пользовательских статусов и черновиков.
Ответ сообщает imported, updated и hasMore. При hasMore увеличьте maxPages (до 10);
это синхронизация свежей выдачи, не полный архив площадки.
Параллельная синхронизация в одном процессе возвращает 409. Redirects и ссылки
пагинации на другой origin запрещены, чтобы не отправить Bearer-токен третьей стороне.
401/403 дают понятную ошибку токена, 429 — сообщение о лимите, тайм-аут — 15 секунд.
Интерфейс передаёт в `skills` значения `profile.skillFilters` из Арсенала.
При включённом `autoSync` главная страница опрашивает синхронизацию каждые 10 минут,
пока вкладка видима; блокировка в localStorage не даёт нескольким вкладкам опрашивать
одновременно.

## Экипировка

`GET /api/gear` → `{items, summary, repos, githubUsername}`. Отсутствующие слоты создаются
при запросе (как и в seed). Элемент `items`: поля `GearItem`, разобранный `checklist`
(`[{id, label, done, optional?}]` вместо `checklistJson`), `state` (`LOCKED` | `IN_PROGRESS` |
`EQUIPPED`) и `canEquip`. `summary = {equipped, total, gearScore, stage, stageLabel}`:
Gear Score — процент готовности, где надетый слот = 100 %, а ненадетый — доля
обязательных пунктов, не больше 90 %. Стадии: «Сборы» (0–2), «Готов к выходу» (3–5),
«Полная экипировка» (6).

`PATCH /api/gear/:slug` принимает `checklist: [{id, done}]` (только изменённые пункты,
неизвестный id → 400) и/или `savedProfileUrl` (http/https или `null`).
У надетого слота чек-лист закрыт (409), ссылку менять можно. Ответ: `{item, summary}`.

`POST /api/gear/:slug/equip` без тела. Если обязательные пункты не отмечены — 409.
Иначе `equippedAt = now` и одна запись `XpLog` `GEAR_EQUIPPED` с ключом
`gear-equipped:<gearId>` и суммой `xpReward`. Повтор возвращает `awarded:false` без XP.
Ответ: `{item, summary, progress, awarded}`.

`POST /api/gear/:slug/prompt` принимает `{"mode":"web"|"api"}` (по умолчанию web).
web возвращает `{version, slot, system, user, web, messages}`; api дополнительно вызывает
провайдера из профиля и добавляет `output`. Ответ не сохраняется и XP не даёт; в режиме
WEB `mode:"api"` возвращает 409. Контекст: профиль, только реальные кейсы, до 15
репозиториев, сохранённые ссылки других слотов; для «Амулета» — пять идей микро-задач.

Слоты (slug → XP): `identity` 50, `github-forge` 75, `telegram-showcase` 50,
`freelancehunt-arena` 100 (пункт «API-токен» необязателен), `western-showcase` 100,
`first-prototype` 120. XP «Оружия» и «Амулета» идёт в ветку WEB, остальных — COMMUNICATION.

## GitHub

`POST /api/github/sync` с `{"username":"octocat"}`:

```bash
curl -s http://127.0.0.1:3000/api/github/sync \
  -H 'Content-Type: application/json' \
  -d '{"username":"octocat"}'
```

Сервер вызывает `GET https://api.github.com/users/{username}/repos?sort=updated&per_page=15`
с `User-Agent`, `X-GitHub-Api-Version` и, если задан, `Authorization: Bearer $GITHUB_TOKEN`.
Ник проверяется по правилам GitHub (до 39 символов, латиница, цифры, дефисы).
404 → 404 «пользователь не найден», 403/429 → 429 с временем сброса лимита, 401 → ошибка
токена, тайм-аут 15 секунд, redirects запрещены. Ник сохраняется в
`UserProfile.githubUsername` только после успешного ответа. Форки пропускаются; репозитории,
выпавшие из выдачи и не импортированные, удаляются из кэша; `homepage` принимается только
как http(s)-ссылка. Успешная синхронизация отмечает пункт «sync» слота «Оружие».
Ответ: `{githubUsername, fetched, skippedForks, created, updated, removed, repos, item, summary}`.
Параллельная синхронизация в одном процессе — 409.

`POST /api/github/repos/:id/import` (тело `{}` или `{"skillBranchId":"skill-web"}`)
создаёт `PortfolioCase` с `isSample:false`, ссылками на код и демо, стеком из языка
и пометками «[Заполните…]» для задачи и результата. Ветка без явного выбора угадывается
по названию/описанию (бот → BOTS, парсер/автоматизация → AUTOMATION, иначе WEB).
Повторный импорт — 409. Id кейса детерминирован (`github-<githubId>`), поэтому +50 XP
(`portfolio-added:<id>`, дейлик «Кузница») начисляется один раз даже после удаления кейса
и повторного импорта. Ответ: `{portfolioCase, repo, progress}`.

Форматы интеграций сверены с официальной документацией:
[GitHub REST — репозитории пользователя](https://docs.github.com/en/rest/repos/repos#list-repositories-for-a-user),
[Freelancehunt](https://apidocs.freelancehunt.com/),
[OpenAI Chat](https://developers.openai.com/api/reference/resources/chat),
[Anthropic Messages](https://platform.claude.com/docs/en/api/messages/create),
[Ollama Chat](https://docs.ollama.com/api/chat).

## Проверка

```bash
npm run db:validate
npm run typecheck
npm test
npm run build
```

Тесты используют отдельную временную SQLite-базу и подменённые HTTP-ответы:
пользовательские данные не изменяются, платные API не вызываются. Реальный запрос
Freelancehunt требует вашего токена; он не использовался при автоматических проверках.
`tests/gear.test.ts` вызывает сами route handlers шага 5; код проекта загружается
динамически после переключения `DATABASE_URL` на временный файл, а тест проверяет,
что общий клиент указывает именно на него.
