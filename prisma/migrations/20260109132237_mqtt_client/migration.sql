/*
  Warnings:

  - The `status` column on the `drone_stations` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `status` column on the `drones` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `currentLocation` column on the `drones` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `status` column on the `missions` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "StationStatus" AS ENUM ('ONLINE', 'OFFLINE', 'MAINTENANCE', 'ERROR');

-- CreateEnum
CREATE TYPE "DroneStatus" AS ENUM ('AVAILABLE', 'FLYING', 'CHARGING', 'MAINTENANCE', 'OFFLINE');

-- CreateEnum
CREATE TYPE "MissionStatus" AS ENUM ('DRAFT', 'READY', 'SENT', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DroneLocation" AS ENUM ('STATION', 'AIR', 'UNKNOWN');

-- AlterTable
ALTER TABLE "drone_stations" DROP COLUMN "status",
ADD COLUMN     "status" "StationStatus" NOT NULL DEFAULT 'ONLINE';

-- AlterTable
ALTER TABLE "drones" DROP COLUMN "status",
ADD COLUMN     "status" "DroneStatus" NOT NULL DEFAULT 'AVAILABLE',
DROP COLUMN "currentLocation",
ADD COLUMN     "currentLocation" "DroneLocation" NOT NULL DEFAULT 'STATION';

-- AlterTable
ALTER TABLE "missions" DROP COLUMN "status",
ADD COLUMN     "status" "MissionStatus" NOT NULL DEFAULT 'DRAFT';
