-- CreateTable
CREATE TABLE "StockStatusSetting" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shopDomain" TEXT NOT NULL,
    "locationSettings" JSONB NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "StockStatusSetting_shopDomain_key" ON "StockStatusSetting"("shopDomain");
