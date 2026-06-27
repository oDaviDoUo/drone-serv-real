// src/missionRoutes.ts
import { Router } from 'express';
import { authenticateToken } from '../authMiddleware.js';
import { publishToMqtt } from '../services/mqttService.js';
import prisma from '../db.js';

const router = Router();

// Применяем middleware (все должны быть залогинены, но роль не важна)
router.use(authenticateToken); 

// ----------------------------------------------------------------
// 1. POST /api/missions: Создать новую миссию
// ----------------------------------------------------------------
router.post('/', async (req, res) => {
    const { name, description } = req.body;
    const userRole = req.userRole;
    const userId = req.userId; 

    if (!name) { 
        return res.status(400).json({ error: "Mission name is required." });
    }

    if (!userId) {
        return res.status(401).json({ error: "Unauthorized." });
    }

    try {
        if (userRole !== 'admin' && userRole !== 'operator') {
            return res.status(403).json({ error: "Forbidden: Only admins and operators can edit missions." });
        }
        const newMission = await prisma.mission.create({
            data: {
                name: name,
                createdById: userId, // Мы сохраняем автора ДЛЯ ИСТОРИИ, но не для блокировки
                description: description || null, 
                missionData: { points: [] },
            },
        });
        
        res.status(201).json({ 
            id: newMission.id, 
            name: newMission.name,
            message: "Mission created successfully."
        });

    } catch (error) {
        console.error("Mission creation failed:", error);
        res.status(500).json({ error: "Failed to create mission." });
    }
});

// ----------------------------------------------------------------
// 2. GET /api/missions/:id: Получить миссию (ВИДЯТ ВСЕ)
// ----------------------------------------------------------------
router.get('/:id', async (req, res) => {
    const { id } = req.params;
    // const userId = req.userId; // Нам больше не нужен ID юзера для проверки прав

    try {
        const mission = await prisma.mission.findUnique({
            where: { 
                id: id, 
                // УБРАЛИ: createdById: userId 
            },
        });

        if (!mission) {
            return res.status(404).json({ error: "Mission not found." });
        }
        
        res.json(mission);
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch mission." });
    }
});

// ----------------------------------------------------------------
// 3. PUT /api/missions/:id: Обновление (РЕДАКТИРУЮТ ВСЕ)
// ----------------------------------------------------------------
router.put('/:id', async (req, res) => {
    const missionId = req.params.id;
    
    const userRole = req.userRole;
    const { name, description, points, rth } = req.body; 

    if (!name && description === undefined && !points && rth === undefined) {
        return res.status(400).json({ error: "No fields provided for update." });
    }

    if (points !== undefined && !Array.isArray(points)) {
        return res.status(400).json({ error: "Points must be an array." });
    }

    try {
        if (userRole !== 'admin' && userRole !== 'operator') {
            return res.status(403).json({ error: "Forbidden: Only admins and operators can edit missions." });
        }
        const dataToUpdate: any = {};
        const mission = await prisma.mission.findUnique({
            where: {
                id: missionId,
            },
        });

        if (!mission) {
            return res.status(404).json({
                error: "Mission not found.",
            });
        }
        if (name) dataToUpdate.name = name;
        if (description !== undefined) dataToUpdate.description = description;
        const missionData = mission.missionData as any;

        if (points !== undefined || rth !== undefined) {
            dataToUpdate.missionData = {
                ...missionData,
                ...(points !== undefined && { points }),
                ...(rth !== undefined && { rth }),
            };
        }
        
        dataToUpdate.updatedAt = new Date();

        const updatedMission = await prisma.mission.updateMany({
            where: {
                id: missionId,
            },
            data: dataToUpdate,
        });

        if (updatedMission.count === 0) {
            return res.status(404).json({ error: "Mission not found." });
        }

        res.status(200).json({ message: "Mission updated successfully." });

    } catch (error) {
        console.error("Mission update failed:", error);
        res.status(500).json({ error: "Failed to update mission." });
    }
});

// ----------------------------------------------------------------
// 4. GET /api/missions: Получить список (ВСЕХ МИССИЙ)
// ----------------------------------------------------------------
router.get('/', async (req, res) => {
    try {
        const missions = await prisma.mission.findMany({
            orderBy: { updatedAt: 'desc' },
            select: {
                id: true,
                name: true,
                description: true,
                status: true,
                createdAt: true,
                updatedAt: true,
                missionData: true, 
                createdBy: { select: { name: true } }
            }
        });

        const result = missions.map(mission => {
            const data = mission.missionData as any;
            const points = data?.points?.length || 0;
            const { missionData, ...rest } = mission;
            return {
                ...rest,
                points
            };
        });

        res.json(result);
    } catch (error) {
        console.error("Fetch missions error:", error);
        res.status(500).json({ error: "Failed to fetch missions list." });
    }
});

// ----------------------------------------------------------------
// 5. DELETE /api/missions/:id: Удалить миссию 
// ----------------------------------------------------------------
router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    const userRole = req.userRole;

    try {
        if (userRole !== 'admin' && userRole !== 'operator') {
            return res.status(403).json({ error: "Forbidden: Only admins and operators can edit missions." });
        }
        const result = await prisma.mission.deleteMany({
            where: {
                id: id,
            },
        });

        if (result.count === 0) {
            return res.status(404).json({ error: "Mission not found." });
        }

        res.status(200).json({ message: "Mission deleted successfully." });

    } catch (error) {
        console.error("Mission deletion failed:", error);
        res.status(500).json({ error: "Failed to delete mission." });
    }
});


export default router;