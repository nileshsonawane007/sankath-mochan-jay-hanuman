-- CreateTable
CREATE TABLE "AppEmbedStatus" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shopDomain" TEXT NOT NULL,
    "themeId" TEXT NOT NULL,
    "themeName" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SetupProgress" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shopDomain" TEXT NOT NULL,
    "selectedThemeId" TEXT,
    "themeCompleted" BOOLEAN NOT NULL DEFAULT false,
    "appEmbedCompleted" BOOLEAN NOT NULL DEFAULT false,
    "appBlockCompleted" BOOLEAN NOT NULL DEFAULT false,
    "widgetCompleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "AppEmbedStatus_shopDomain_themeId_key" ON "AppEmbedStatus"("shopDomain", "themeId");

-- CreateIndex
CREATE UNIQUE INDEX "SetupProgress_shopDomain_key" ON "SetupProgress"("shopDomain");
