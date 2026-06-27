/*
  Warnings:

  - A unique constraint covering the columns `[name]` on the table `drones` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "StreamProtocol" AS ENUM ('WEBRTC', 'RTMP');

-- CreateEnum
CREATE TYPE "StreamStatus" AS ENUM ('LIVE', 'OFFLINE', 'ERROR');

-- AlterTable
ALTER TABLE "drones" ADD COLUMN     "activeStreamId" TEXT,
ADD COLUMN     "name" TEXT;

-- CreateTable
CREATE TABLE "streams" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "protocol" "StreamProtocol" NOT NULL DEFAULT 'RTMP',
    "status" "StreamStatus" NOT NULL DEFAULT 'OFFLINE',
    "url" TEXT,
    "devicePath" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "droneId" TEXT,
    "stationId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "streams_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "streams_stationId_key" ON "streams"("stationId");

-- CreateIndex
CREATE UNIQUE INDEX "drones_name_key" ON "drones"("name");

-- AddForeignKey
ALTER TABLE "streams" ADD CONSTRAINT "streams_droneId_fkey" FOREIGN KEY ("droneId") REFERENCES "drones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "streams" ADD CONSTRAINT "streams_stationId_fkey" FOREIGN KEY ("stationId") REFERENCES "drone_stations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
