// src/influxService.ts
import { InfluxDB, Point } from '@influxdata/influxdb-client';
import * as dotenv from 'dotenv';
dotenv.config();

const url = process.env.INFLUX_URL || '';
const token = process.env.INFLUX_TOKEN || ''; 
const org = process.env.INFLUX_ORG || 'drone_mission'; 
const bucket = process.env.INFLUX_BUCKET || 'drone_telemetry';

if (!url || !token) {
    console.error("InfluxDB credentials not set in .env. Telemetry will not be recorded.");
}

// Инициализация клиента
const influxDB = new InfluxDB({ url, token });
// API для записи (используем nanoseconds 'ns' для точности)
const writeApi = influxDB.getWriteApi(org, bucket, 'ns');
// API для чтения (нужен для запросов Flux)
const queryApi = influxDB.getQueryApi(org);

export const writeDroneTelemetry = (data: {
    drone_id: string;
    mission_id: string;
    lat: number;
    lng: number;
    altitude_m: number;
    speed_mps: number;
    battery_level: number;
}) => {
    const point = new Point('drone_telemetry')
        // Теги (Tags): для индексации
        .tag('drone_id', data.drone_id)
        .tag('mission_id', data.mission_id)
        // Поля (Fields): для значений
        .floatField('latitude', data.lat)
        .floatField('longitude', data.lng)
        .floatField('altitude_m', data.altitude_m)
        .floatField('speed_mps', data.speed_mps)
        .floatField('battery_level_pct', data.battery_level);
    
    // Запись точки
    writeApi.writePoint(point);
    // writeApi.flush() можно вызвать периодически для отправки батча
};

export const getLatestDroneLocation = async (droneId: string) => {
    const fluxQuery = `
        from(bucket: "${bucket}")
          |> range(start: -30m)
          |> filter(fn: (r) => r["_measurement"] == "drone_telemetry")
          |> filter(fn: (r) => r["drone_id"] == "${droneId}")
          |> last()
          |> pivot(
            rowKey:["_time", "drone_id", "mission_id"],
            columnKey: ["_field"],                      
            valueColumn: "_value"                      
          )
          |> keep(columns: ["_time", "latitude", "longitude", "altitude_m", "speed_mps", "battery_level_pct"])
          |> yield(name: "last_telemetry")
    `;

    try {
        const results = await queryApi.collectRows(fluxQuery);
        
        if (results.length === 0) return null;

        const latestData = {
            time: (results[0] as any)._time,
            latitude: (results[0] as any).latitude,
            longitude: (results[0] as any).longitude,
            altitude_m: (results[0] as any).altitude_m,
            battery_level_pct: (results[0] as any).battery_level_pct,
            speed_mps: (results[0] as any).speed_mps,
        };
        return latestData;

    } catch (error) {
        console.error(`Error querying InfluxDB for drone ${droneId}:`, error);
        return null;
    }
};