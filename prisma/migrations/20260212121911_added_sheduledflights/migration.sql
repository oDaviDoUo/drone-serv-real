-- CreateEnum
CREATE TYPE "ScheduleStatus" AS ENUM ('SCHEDULED', 'DISPATCHED', 'COMPLETED', 'CANCELLED', 'DELAYED');

-- CreateTable
CREATE TABLE "scheduled_flights" (
    "id" TEXT NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "color" TEXT NOT NULL DEFAULT '#FFE174',
    "status" "ScheduleStatus" NOT NULL DEFAULT 'SCHEDULED',
    "droneId" TEXT NOT NULL,
    "missionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scheduled_flights_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "scheduled_flights_startTime_endTime_idx" ON "scheduled_flights"("startTime", "endTime");

-- AddForeignKey
ALTER TABLE "scheduled_flights" ADD CONSTRAINT "scheduled_flights_droneId_fkey" FOREIGN KEY ("droneId") REFERENCES "drones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_flights" ADD CONSTRAINT "scheduled_flights_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "missions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
