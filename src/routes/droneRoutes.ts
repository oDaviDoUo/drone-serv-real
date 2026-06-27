// src/droneRoutes.ts

import { Router } from 'express';
import { DroneStatus, DroneLocation } from '@prisma/client';
import { authenticateToken } from '../authMiddleware.js';
// Не забудьте .js при импорте в режиме ESM
import { getLatestDroneLocation, writeDroneTelemetry } from '../influxService.js'; 
import { publishToMqtt } from '../services/mqttService.js'; 
import prisma from '../db.js';

const router = Router();
router.use(authenticateToken);

router.get('/', async (req, res) => {
    try {
        const drones = await prisma.drone.findMany({
            select: {
                id: true,
                serialNumber: true,
                name: true,
                model: true,
                status: true,
                batteryLevel: true,
                currentLocation: true,
                owner: {
                    select: {
                        name: true
                    }
                }
            }
            });
        const dronesWithTelemetry = await Promise.all(drones.map(async (drone) => {
            const latestLocation = await getLatestDroneLocation(drone.id);
            return { ...drone, telemetry: latestLocation };
        }));
        res.json(dronesWithTelemetry);
    } catch (error) {
        console.error("Error fetching drones status:", error);
        res.status(500).json({ error: "Failed to fetch drone list." });
    }
});

router.post('/telemetry', async (req, res) => {
    const { droneId, missionId, lat, lng, speed, battery, altitude } = req.body;

    writeDroneTelemetry({ 
        drone_id: droneId, 
        mission_id: missionId, 
        lat, 
        lng, 
        speed_mps: speed, 
        battery_level: battery,
        altitude_m: altitude || 0 
    });

    try {
        let status = DroneStatus.FLYING;
        let location = DroneLocation.AIR;

        await prisma.drone.update({
            where: { id: droneId },
            data: {
                batteryLevel: battery,
                status,
                currentLocation: location
            }
        });
    } catch (e) {
        console.error("Error updating drone status in Postgres:", e);
    }

    res.status(202).send('Telemetry received and processed.');
});

router.post('/:id/command', async (req, res) => {
    const droneId = req.params.id;
    const { command, params } = req.body;
    if (!command) {
        return res.status(400).json({ error: "Command name is required." });
    }
    try {
        const topic = `drone/${droneId}/command`;
        const mqttPayload = {
            command: command,
            params: params || {},
            timestamp: Date.now()
        };
        publishToMqtt(topic, mqttPayload);
        console.log(`[COMMAND] Sent ${command} to drone ${droneId}`);
        res.status(200).json({ 
            success: true, 
            message: `Command '${command}' sent to drone.` 
        });
    } catch (error) {
        console.error("Failed to send command:", error);
        res.status(500).json({ error: "Internal server error while sending command." });
    }
});


export default router;