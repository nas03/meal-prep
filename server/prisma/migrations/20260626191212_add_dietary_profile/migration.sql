-- CreateTable
CREATE TABLE "Profile" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "dailyCalories" REAL,
    "dailyProtein" REAL,
    "dailyFiber" REAL,
    "dailyCarbs" REAL,
    "preferences" TEXT,
    "allergies" TEXT,
    "updatedAt" DATETIME NOT NULL
);
