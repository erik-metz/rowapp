-- CreateTable
CREATE TABLE "Profile" (
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "birthYear" INTEGER,
    "weightKg" DOUBLE PRECISION,
    "heightCm" DOUBLE PRECISION,
    "restingHr" INTEGER,
    "maxHr" INTEGER,
    "experience" TEXT,
    "device" JSONB,
    "settings" JSONB,
    "refPower" INTEGER,
    "coachStyle" TEXT,
    "lang" TEXT,
    "onboarded" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Profile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Workout" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "key" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "amount" INTEGER,
    "intensity" TEXT,
    "label" TEXT,
    "complete" BOOLEAN NOT NULL DEFAULT false,
    "refPower" INTEGER,
    "durationS" INTEGER NOT NULL DEFAULT 0,
    "distanceM" INTEGER NOT NULL DEFAULT 0,
    "strokes" INTEGER NOT NULL DEFAULT 0,
    "avgWatts" INTEGER,
    "maxWatts" INTEGER,
    "avgSpm" DOUBLE PRECISION,
    "kcal" INTEGER,
    "avgHr" INTEGER,
    "maxHr" INTEGER,
    "quality" INTEGER,
    "points" INTEGER,
    "inZone" INTEGER,
    "trackPoints" INTEGER NOT NULL DEFAULT 0,
    "technique" TEXT,
    "drills" JSONB,
    "plan" JSONB,
    "segments" JSONB,
    "source" TEXT,
    "stravaActivityId" TEXT,
    "raw" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Workout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutSeries" (
    "workoutId" TEXT NOT NULL,
    "t" DOUBLE PRECISION[],
    "dist" DOUBLE PRECISION[],
    "hr" DOUBLE PRECISION[],

    CONSTRAINT "WorkoutSeries_pkey" PRIMARY KEY ("workoutId")
);

-- CreateTable
CREATE TABLE "WorkoutStrokes" (
    "workoutId" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "rows" JSONB NOT NULL,

    CONSTRAINT "WorkoutStrokes_pkey" PRIMARY KEY ("workoutId")
);

-- CreateTable
CREATE TABLE "FitnessTest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "map" INTEGER NOT NULL,
    "ftp" INTEGER NOT NULL,
    "ref" INTEGER NOT NULL,
    "steps" INTEGER NOT NULL,
    "peak" DOUBLE PRECISION,
    "maxSpm" DOUBLE PRECISION,
    "maxHr" INTEGER,
    "thresholdHr" INTEGER,
    "raw" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FitnessTest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalBest" (
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "workoutId" TEXT NOT NULL,
    "durationS" INTEGER NOT NULL,
    "distanceM" INTEGER NOT NULL,
    "achievedAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PersonalBest_pkey" PRIMARY KEY ("userId","key")
);

-- CreateIndex
CREATE INDEX "Workout_userId_startedAt_idx" ON "Workout"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "Workout_userId_key_idx" ON "Workout"("userId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "Workout_userId_clientId_key" ON "Workout"("userId", "clientId");

-- CreateIndex
CREATE INDEX "FitnessTest_userId_date_idx" ON "FitnessTest"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "FitnessTest_userId_clientId_key" ON "FitnessTest"("userId", "clientId");

-- AddForeignKey
ALTER TABLE "WorkoutSeries" ADD CONSTRAINT "WorkoutSeries_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "Workout"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutStrokes" ADD CONSTRAINT "WorkoutStrokes_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "Workout"("id") ON DELETE CASCADE ON UPDATE CASCADE;
