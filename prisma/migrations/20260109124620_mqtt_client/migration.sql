-- CreateEnum
CREATE TYPE "MqttClientType" AS ENUM ('DRONE', 'STATION');

-- CreateTable
CREATE TABLE "MqttClient" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passHash" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "type" "MqttClientType" NOT NULL,
    "droneId" TEXT,
    "stationId" TEXT,
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MqttClient_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MqttClient_username_key" ON "MqttClient"("username");

-- CreateIndex
CREATE UNIQUE INDEX "MqttClient_droneId_key" ON "MqttClient"("droneId");

-- CreateIndex
CREATE UNIQUE INDEX "MqttClient_stationId_key" ON "MqttClient"("stationId");

-- AddForeignKey
ALTER TABLE "MqttClient" ADD CONSTRAINT "MqttClient_droneId_fkey" FOREIGN KEY ("droneId") REFERENCES "drones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MqttClient" ADD CONSTRAINT "MqttClient_stationId_fkey" FOREIGN KEY ("stationId") REFERENCES "drone_stations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
