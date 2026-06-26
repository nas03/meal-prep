-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_MealPlan" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "budget" REAL NOT NULL,
    "weeks" INTEGER NOT NULL,
    "stores" TEXT NOT NULL,
    "startDate" DATETIME,
    "isHistory" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_MealPlan" ("budget", "createdAt", "id", "startDate", "stores", "weeks") SELECT "budget", "createdAt", "id", "startDate", "stores", "weeks" FROM "MealPlan";
DROP TABLE "MealPlan";
ALTER TABLE "new_MealPlan" RENAME TO "MealPlan";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
