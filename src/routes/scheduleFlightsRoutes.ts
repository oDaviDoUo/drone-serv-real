// src/routes/scheduleFlightsRoutes.ts
import { Router } from 'express';
import { authenticateToken } from '../authMiddleware.js';

import prisma from '../db.js';

const router = Router();

router.use(authenticateToken); 

// 1. Создать событие в расписании
router.post('/', async (req, res) => {
    const { droneId, missionId, start, end, description, color } = req.body;

    if (!droneId || !missionId || !start || !end) {
        return res.status(400).json({ error: "Missing required fields (droneId, missionId, start, end)" });
    }

    const startTime = new Date(start);
    const endTime = new Date(end);

    // Базовая проверка валидности дат
    if (startTime >= endTime) {
        return res.status(400).json({ error: "Start time must be before end time" });
    }

    try {
        // --- ТВОЯ ЛОГИКА ПРОВЕРКИ ПЕРЕСЕЧЕНИЙ ---
        const conflictingFlight = await prisma.scheduledFlight.findFirst({
            where: {
                droneId: droneId,
                status: { not: 'CANCELLED' },
                AND: [
                    { startTime: { lt: endTime } },
                    { endTime: { gt: startTime } }  
                ]
            }
        });

        if (conflictingFlight) {

            return res.status(409).json({ 
                error: `Drone is busy during this time`,
                conflictId: conflictingFlight.id 
            });
        }

        const newSchedule = await prisma.scheduledFlight.create({
            data: {
                startTime,
                endTime,
                droneId,
                missionId,
                description,
                color: color || '#FFE174',
                status: 'SCHEDULED'
            }
        });

        res.status(201).json(newSchedule);

    } catch (error) {
        console.error("Scheduling failed:", error);
        res.status(500).json({ error: "Failed to schedule flight" });
    }
});

router.get('/', async (req, res) => {
    const { start, end, droneId } = req.query;

    const whereClause: any = {
        status: { not: 'CANCELLED' } 
    };

    if (start && end) {
        whereClause.AND = [
            { startTime: { gte: new Date(start as string) } },
            { endTime: { lte: new Date(end as string) } }
        ];
    }

    // Фильтр по конкретному дрону
    if (droneId) {
        whereClause.droneId = droneId as string;
    }

    try {
        const flights = await prisma.scheduledFlight.findMany({
            where: whereClause,
            include: {
                mission: { select: { name: true } },
                drone: { select: { name: true, serialNumber: true } }
            },
            orderBy: { startTime: 'asc' }
        });
        res.json(flights);
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch schedule" });
    }
});

router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.scheduledFlight.update({
            where: { id },
            data: { status: 'CANCELLED' }
        });
        res.json({ message: "Flight cancelled" });
    } catch (error) {
        res.status(500).json({ error: "Failed to cancel flight" });
    }
});

export default router;