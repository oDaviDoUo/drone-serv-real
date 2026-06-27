-- DropForeignKey
ALTER TABLE "public"."missions" DROP CONSTRAINT "missions_homeStationId_fkey";

-- AlterTable
ALTER TABLE "missions" ALTER COLUMN "homeStationId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "missions" ADD CONSTRAINT "missions_homeStationId_fkey" FOREIGN KEY ("homeStationId") REFERENCES "drone_stations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
