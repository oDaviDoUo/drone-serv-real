import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { PrismaClient } from '@prisma/client';
import missionRoutes from './routes/missionRoutes.js';
import droneRoutes from './routes/droneRoutes.js';
import stationRoutes from './routes/stationRoutes.js';
import authRoutes from './routes/authRoutes.js';
import noFlyZonesRouter from './routes/flyzonesRoutes.js';
import scheduleRoutes from './routes/scheduleFlightsRoutes.js'
import cookieParser from 'cookie-parser';
import cron from 'node-cron';
import { updateFlyZones } from './services/flyzonefetch.js';
import prisma from './db.js';
import { connectMQTT, setMqttMessageHandler } from './services/mqttService.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const corsOptions = {
  origin: [
    'http://localhost:3000',
    `http://${process.env.ALLOWED_IP}:3000`,
  ],
  credentials: true,
  methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
  allowedHeaders: 'Content-Type,Authorization',
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRoutes); 
app.use('/api/missions', missionRoutes);
app.use('/api/drones', droneRoutes);
app.use('/api/stations', stationRoutes);
app.use('/api/flyzones', noFlyZonesRouter);
app.use('/api/schedule', scheduleRoutes);

app.get('/', (req, res) => {
  res.send('HIT Mission Server is running!');
});

type EntityType = 'drone' | 'station';
type AllowedMessageType = 'telemtry' | 'status' | 'mission' | 'command' | 'drones' | 'telemetry';

async function main() {

  await updateFlyZones();
  cron.schedule('0 */6 * * *', async () => {
    try {
      await updateFlyZones();
    } catch (err) {
      console.error('[FLYZONES] update failed', err);
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server });

  const mqttClient = connectMQTT();  

  setMqttMessageHandler((topic, payload) => {
    console.log(`[INDEX] Incoming MQTT: ${topic}`);
    try {
      const parts = topic.split('/');
      if (parts.length !== 3) return;

      const [entityRaw, entityId, messageTypeRaw] = parts;
      const entity: EntityType = entityRaw as EntityType;
      const messageType: AllowedMessageType = messageTypeRaw as AllowedMessageType;

      if (!['drone', 'station'].includes(entity)) return;
      
      const allowedTypes: AllowedMessageType[] = ['telemetry', 'status', 'mission', 'command', 'drones'];
      if (!allowedTypes.includes(messageType)) return;

      const raw = payload.toString();
      let data;
      try {
          data = JSON.parse(raw);
      } catch {
          return;
      }

      const message = JSON.stringify({
        entity,
        entityId,
        type: messageType,
        data,
      });

      wss.clients.forEach(client => {
          if (client.readyState === WebSocket.OPEN) {
              client.send(message);
              console.log("Sent to WS client");
          }
      });
    } catch (e) {
      console.error('[MQTT] message handler failed', topic, e);
    }
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server ready at http://0.0.0.0:${PORT}`);
  });
}

main()
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
