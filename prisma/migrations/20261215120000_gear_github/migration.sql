-- AlterTable
-- ADD COLUMN не пересоздаёт таблицу: CHECK-ограничения начальной миграции сохраняются.
ALTER TABLE "UserProfile" ADD COLUMN "githubUsername" TEXT;

-- CreateTable
CREATE TABLE "GearItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL DEFAULT 'local-user',
    "slug" TEXT NOT NULL,
    "slot" TEXT NOT NULL CHECK ("slot" IN ('HELMET', 'WEAPON', 'SHIELD', 'ARMOR', 'CLOAK', 'AMULET')),
    "title" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "platformUrl" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "checklistJson" JSONB NOT NULL DEFAULT '[]' CHECK (json_valid("checklistJson") AND json_type("checklistJson") = 'array'),
    "savedProfileUrl" TEXT,
    "xpReward" INTEGER NOT NULL CHECK ("xpReward" > 0),
    "equippedAt" DATETIME,
    "sortOrder" INTEGER NOT NULL DEFAULT 0 CHECK ("sortOrder" >= 0),
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "GearItem_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GithubRepo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL DEFAULT 'local-user',
    "githubId" INTEGER NOT NULL CHECK ("githubId" > 0),
    "name" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "description" TEXT,
    "htmlUrl" TEXT NOT NULL CHECK ("htmlUrl" LIKE 'https://github.com/%'),
    "homepage" TEXT,
    "language" TEXT,
    "stargazersCount" INTEGER NOT NULL DEFAULT 0 CHECK ("stargazersCount" >= 0),
    "pushedAt" DATETIME NOT NULL,
    "syncedAt" DATETIME NOT NULL,
    "importedCaseId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "GithubRepo_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GithubRepo_importedCaseId_fkey" FOREIGN KEY ("importedCaseId") REFERENCES "PortfolioCase" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "GearItem_profileId_slug_key" ON "GearItem"("profileId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "GearItem_profileId_slot_key" ON "GearItem"("profileId", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "GithubRepo_importedCaseId_key" ON "GithubRepo"("importedCaseId");

-- CreateIndex
CREATE INDEX "GithubRepo_profileId_pushedAt_idx" ON "GithubRepo"("profileId", "pushedAt");

-- CreateIndex
CREATE UNIQUE INDEX "GithubRepo_profileId_githubId_key" ON "GithubRepo"("profileId", "githubId");
