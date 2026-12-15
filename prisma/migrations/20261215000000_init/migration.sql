-- CreateTable
CREATE TABLE "UserProfile" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'local-user',
    "displayName" TEXT NOT NULL,
    "positioning" TEXT NOT NULL,
    "tools" JSONB NOT NULL DEFAULT '[]',
    "languages" JSONB NOT NULL DEFAULT '["RU","UK","EN"]',
    "timeZone" TEXT NOT NULL DEFAULT 'Europe/Kyiv',
    "aiMode" TEXT NOT NULL DEFAULT 'WEB',
    "aiProvider" TEXT NOT NULL DEFAULT 'OPENAI_COMPATIBLE',
    "autoSync" BOOLEAN NOT NULL DEFAULT false,
    "skillFilters" JSONB NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SkillBranch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL DEFAULT 'local-user',
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SkillBranch_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL DEFAULT 'local-user',
    "platform" TEXT NOT NULL,
    "externalId" TEXT,
    "dedupeKey" TEXT,
    "sourceUrl" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "rawText" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "skillBranchId" TEXT NOT NULL,
    "tags" JSONB NOT NULL DEFAULT '[]',
    "budgetType" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "budgetMinMinor" INTEGER CHECK ("budgetMinMinor" IS NULL OR "budgetMinMinor" >= 0),
    "budgetMaxMinor" INTEGER CHECK ("budgetMaxMinor" IS NULL OR ("budgetMaxMinor" >= 0 AND ("budgetMinMinor" IS NULL OR "budgetMaxMinor" >= "budgetMinMinor"))),
    "currency" TEXT,
    "deadlineAt" DATETIME,
    "clientName" TEXT,
    "sourcePublishedAt" DATETIME,
    "importedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSyncedAt" DATETIME,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "scoutScore" INTEGER CHECK ("scoutScore" IS NULL OR "scoutScore" BETWEEN 1 AND 10),
    "scoutSummary" TEXT,
    "scoutRedFlags" JSONB NOT NULL DEFAULT '[]',
    "recommendedCaseId" TEXT,
    "proposalDraft" TEXT NOT NULL DEFAULT '',
    "finalProposal" TEXT NOT NULL DEFAULT '',
    "developerPlan" TEXT NOT NULL DEFAULT '',
    "portfolioDraft" TEXT NOT NULL DEFAULT '',
    "solutionNotes" TEXT NOT NULL DEFAULT '',
    "reviewedAt" DATETIME,
    "proposalSentAt" DATETIME,
    "dialogueStartedAt" DATETIME,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Project_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Project_skillBranchId_fkey" FOREIGN KEY ("skillBranchId") REFERENCES "SkillBranch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Project_recommendedCaseId_fkey" FOREIGN KEY ("recommendedCaseId") REFERENCES "PortfolioCase" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PortfolioCase" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL DEFAULT 'local-user',
    "skillBranchId" TEXT NOT NULL,
    "sourceProjectId" TEXT,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "problem" TEXT NOT NULL,
    "solution" TEXT NOT NULL,
    "stack" JSONB NOT NULL DEFAULT '[]',
    "outcome" TEXT NOT NULL,
    "durationDays" INTEGER CHECK ("durationDays" IS NULL OR "durationDays" >= 0),
    "repositoryUrl" TEXT,
    "demoUrl" TEXT,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PortfolioCase_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PortfolioCase_skillBranchId_fkey" FOREIGN KEY ("skillBranchId") REFERENCES "SkillBranch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PortfolioCase_sourceProjectId_fkey" FOREIGN KEY ("sourceProjectId") REFERENCES "Project" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "XpLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL DEFAULT 'local-user',
    "skillBranchId" TEXT NOT NULL,
    "projectId" TEXT,
    "portfolioCaseId" TEXT,
    "dailyQuestId" TEXT,
    "action" TEXT NOT NULL,
    "amount" INTEGER NOT NULL CHECK ("amount" > 0),
    "idempotencyKey" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "activityDay" TEXT NOT NULL,
    "timeZone" TEXT NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "XpLog_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "XpLog_skillBranchId_fkey" FOREIGN KEY ("skillBranchId") REFERENCES "SkillBranch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "XpLog_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "XpLog_portfolioCaseId_fkey" FOREIGN KEY ("portfolioCaseId") REFERENCES "PortfolioCase" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "XpLog_dailyQuestId_fkey" FOREIGN KEY ("dailyQuestId") REFERENCES "DailyQuest" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DailyQuest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL DEFAULT 'local-user',
    "day" TEXT NOT NULL,
    "timeZone" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "target" INTEGER NOT NULL CHECK ("target" > 0),
    "progress" INTEGER NOT NULL DEFAULT 0 CHECK ("progress" >= 0 AND "progress" <= "target"),
    "rewardXp" INTEGER NOT NULL CHECK ("rewardXp" > 0),
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DailyQuest_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "SkillBranch_profileId_key_key" ON "SkillBranch"("profileId", "key");

-- CreateIndex
CREATE INDEX "Project_profileId_status_importedAt_idx" ON "Project"("profileId", "status", "importedAt");

-- CreateIndex
CREATE INDEX "Project_profileId_skillBranchId_idx" ON "Project"("profileId", "skillBranchId");

-- CreateIndex
CREATE INDEX "Project_sourcePublishedAt_idx" ON "Project"("sourcePublishedAt");

-- CreateIndex
CREATE INDEX "Project_recommendedCaseId_idx" ON "Project"("recommendedCaseId");

-- CreateIndex
CREATE UNIQUE INDEX "Project_profileId_platform_externalId_key" ON "Project"("profileId", "platform", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Project_profileId_dedupeKey_key" ON "Project"("profileId", "dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "PortfolioCase_sourceProjectId_key" ON "PortfolioCase"("sourceProjectId");

-- CreateIndex
CREATE INDEX "PortfolioCase_profileId_skillBranchId_idx" ON "PortfolioCase"("profileId", "skillBranchId");

-- CreateIndex
CREATE UNIQUE INDEX "XpLog_dailyQuestId_key" ON "XpLog"("dailyQuestId");

-- CreateIndex
CREATE INDEX "XpLog_profileId_createdAt_idx" ON "XpLog"("profileId", "createdAt");

-- CreateIndex
CREATE INDEX "XpLog_profileId_activityDay_action_idx" ON "XpLog"("profileId", "activityDay", "action");

-- CreateIndex
CREATE INDEX "XpLog_skillBranchId_idx" ON "XpLog"("skillBranchId");

-- CreateIndex
CREATE INDEX "XpLog_projectId_idx" ON "XpLog"("projectId");

-- CreateIndex
CREATE INDEX "XpLog_portfolioCaseId_idx" ON "XpLog"("portfolioCaseId");

-- CreateIndex
CREATE UNIQUE INDEX "XpLog_profileId_idempotencyKey_key" ON "XpLog"("profileId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "DailyQuest_profileId_day_idx" ON "DailyQuest"("profileId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "DailyQuest_profileId_day_type_key" ON "DailyQuest"("profileId", "day", "type");

