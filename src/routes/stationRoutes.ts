// src/stationRoutes.ts
import { Router } from 'express';
import { Prisma, StationStatus } from '@prisma/client';
import { authenticateToken } from '../authMiddleware.js';
import prisma from '../db.js';

const router = Router();

router.use(authenticateToken);

router.post('/', async (req, res) => {
  const { name, lat, lng, maxCapacity, sensorData } = req.body;

  if (!name || typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ error: 'Required fields: name, lat (number), lng (number).' });
  }

  try {
    const createData: Prisma.DroneStationCreateInput = {
      name,
      lat,
      lng,
      ...(typeof maxCapacity === 'number' ? { maxCapacity } : {}),
      ...(sensorData !== undefined ? { sensorData: sensorData as Prisma.InputJsonValue } : {}),
    };

    const station = await prisma.droneStation.create({ data: createData });
    res.status(201).json(station);
  } catch (err: any) {
    console.error('Create station failed:', err);
    if (err?.code === 'P2002') {
      return res.status(409).json({ error: 'Station with this name already exists.' });
    }
    res.status(500).json({ error: 'Failed to create station.' });
  }
});

router.get('/', async (req, res) => {
  const { name } = req.query;
  try {
    const stations = await prisma.droneStation.findMany({
      where: name ? { name: { contains: String(name), mode: 'insensitive' } } : {},
      select: {
        id: true,
        name: true,
        lat: true,
        lng: true,
        maxCapacity: true,
        status: true,
        sensorData: true,
        dockedDrones: { select: { id: true } },
      },
    });
    const result = stations.map(s => ({
      ...s,
      dockedCount: s.dockedDrones.length,
      dockedDrones: undefined,
    }));

    res.json(result);
  } catch (err) {
    console.error('Fetch stations failed:', err);
    res.status(500).json({ error: 'Failed to fetch stations.' });
  }
});

router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const station = await prisma.droneStation.findUnique({
      where: { id },
      include: {
        dockedDrones: true,
        homeMissions: { select: { id: true, name: true, status: true } },
      },
    });
    if (!station) return res.status(404).json({ error: 'Station not found.' });
    res.json(station);
  } catch (err) {
    console.error('Get station failed:', err);
    res.status(500).json({ error: 'Failed to fetch station.' });
  }
});

// Update station (partial)
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { name, lat, lng, maxCapacity, sensorData, status } = req.body;

  if (name === undefined && lat === undefined && lng === undefined && maxCapacity === undefined && sensorData === undefined && status === undefined) {
    return res.status(400).json({ error: 'No fields provided for update.' });
  }

  const dataToUpdate: any = {};
  if (name !== undefined) dataToUpdate.name = name;
  if (lat !== undefined) dataToUpdate.lat = lat;
  if (lng !== undefined) dataToUpdate.lng = lng;
  if (maxCapacity !== undefined) dataToUpdate.maxCapacity = maxCapacity;
  if (sensorData !== undefined) dataToUpdate.sensorData = sensorData;
  if (status !== undefined) dataToUpdate.status = status;

  try {
    const updated = await prisma.droneStation.updateMany({
      where: { id },
      data: dataToUpdate,
    });
    if (updated.count === 0) return res.status(404).json({ error: 'Station not found.' });
    res.json({ message: 'Station updated successfully.' });
  } catch (err: any) {
    console.error('Update station failed:', err);
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Name conflict.' });
    }
    res.status(500).json({ error: 'Failed to update station.' });
  }
});

// Delete station
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await prisma.droneStation.deleteMany({ where: { id } });
    if (result.count === 0) return res.status(404).json({ error: 'Station not found.' });
    res.json({ message: 'Station deleted.' });
  } catch (err) {
    console.error('Delete station failed:', err);
    res.status(500).json({ error: 'Failed to delete station.' });
  }
});

// Open station (command)
router.post('/:id/open', async (req, res) => {
  const { id } = req.params;
  try {
    const updated = await prisma.droneStation.updateMany({
      where: { id },
      data: { status: StationStatus.ONLINE },
    });
    if (updated.count === 0) return res.status(404).json({ error: 'Station not found.' });
    res.json({ message: 'Station opened.' });
  } catch (err) {
    console.error('Open station failed:', err);
    res.status(500).json({ error: 'Failed to open station.' });
  }
});

// Close station (command)
router.post('/:id/close', async (req, res) => {
  const { id } = req.params;
  try {
    const updated = await prisma.droneStation.updateMany({
      where: { id },
      data: { status: StationStatus.OFFLINE },
    });
    if (updated.count === 0) return res.status(404).json({ error: 'Station not found.' });
    res.json({ message: 'Station closed.' });
  } catch (err) {
    console.error('Close station failed:', err);
    res.status(500).json({ error: 'Failed to close station.' });
  }
});

// Get status summary
router.get('/:id/status', async (req, res) => {
  const { id } = req.params;
  try {
    const station = await prisma.droneStation.findUnique({
      where: { id },
      include: { dockedDrones: true },
    });
    if (!station) return res.status(404).json({ error: 'Station not found.' });

    const dockedCount = station.dockedDrones.length;
    const batterySummary = station.dockedDrones.length
      ? {
          avgBattery: station.dockedDrones.reduce((s, d) => s + (d.batteryLevel ?? 0), 0) / station.dockedDrones.length,
          minBattery: Math.min(...station.dockedDrones.map(d => d.batteryLevel ?? 0)),
          maxBattery: Math.max(...station.dockedDrones.map(d => d.batteryLevel ?? 0)),
        }
      : { avgBattery: null, minBattery: null, maxBattery: null };

    res.json({
      id: station.id,
      name: station.name,
      status: station.status,
      dockedCount,
      batterySummary,
    });
  } catch (err) {
    console.error('Get status failed:', err);
    res.status(500).json({ error: 'Failed to fetch status.' });
  }
});

// Get telemetry (sensorData)
router.get('/:id/telemetry', async (req, res) => {
  const { id } = req.params;
  try {
    const station = await prisma.droneStation.findUnique({ where: { id }, select: { sensorData: true } });
    if (!station) return res.status(404).json({ error: 'Station not found.' });
    res.json({ sensorData: station.sensorData ?? {} });
  } catch (err) {
    console.error('Get telemetry failed:', err);
    res.status(500).json({ error: 'Failed to fetch telemetry.' });
  }
});

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { name, lat, lng, maxCapacity, sensorData, status } = req.body;

  if (name === undefined && lat === undefined && lng === undefined && maxCapacity === undefined && sensorData === undefined && status === undefined) {
    return res.status(400).json({ error: 'No fields provided for update.' });
  }

  // Используем конкретный тип UpdateInput
  const dataToUpdate: Prisma.DroneStationUpdateInput = {
    ...(name !== undefined ? { name } : {}),
    ...(lat !== undefined ? { lat } : {}),
    ...(lng !== undefined ? { lng } : {}),
    ...(maxCapacity !== undefined ? { maxCapacity } : {}),
    ...(status !== undefined ? { status } : {}),
    ...(sensorData !== undefined ? { sensorData: sensorData as Prisma.InputJsonValue } : {}),
  };

  try {
    // update вместо updateMany — если id уникален, update удобнее и возвращает объект
    const updatedStation = await prisma.droneStation.update({
      where: { id },
      data: dataToUpdate,
    });
    res.json({ message: 'Station updated successfully.', station: updatedStation });
  } catch (err: any) {
    console.error('Update station failed:', err);
    if (err?.code === 'P2025') {
      return res.status(404).json({ error: 'Station not found.' });
    }
    if (err?.code === 'P2002') {
      return res.status(409).json({ error: 'Name conflict.' });
    }
    res.status(500).json({ error: 'Failed to update station.' });
  }
});


export default router;
