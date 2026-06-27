-- AlterTable
ALTER TABLE "MealPlan" ADD COLUMN "actualSpend" REAL;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Recipe" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "prepTime" INTEGER NOT NULL,
    "instructions" TEXT NOT NULL,
    "protein" REAL NOT NULL,
    "fiber" REAL NOT NULL,
    "carbs" REAL NOT NULL,
    "calories" REAL NOT NULL,
    "tags" TEXT NOT NULL,
    "servings" INTEGER NOT NULL DEFAULT 1,
    "rating" INTEGER,
    "notes" TEXT,
    "imageUrl" TEXT
);
INSERT INTO "new_Recipe" ("calories", "carbs", "fiber", "id", "instructions", "name", "prepTime", "protein", "tags") SELECT "calories", "carbs", "fiber", "id", "instructions", "name", "prepTime", "protein", "tags" FROM "Recipe";
DROP TABLE "Recipe";
ALTER TABLE "new_Recipe" RENAME TO "Recipe";
CREATE UNIQUE INDEX "Recipe_name_key" ON "Recipe"("name");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
