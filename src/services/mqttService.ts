// src/services/mqttService.ts
import mqtt, { MqttClient } from 'mqtt';
import dotenv from 'dotenv';

dotenv.config();


let mqttClient: MqttClient | null = null;

type MessageCallback = (topic: string, payload: Buffer) => void;
let onMessageCallback: MessageCallback | null = null;

export const setMqttMessageHandler = (cb: MessageCallback) => {
  onMessageCallback = cb;
};

export const connectMQTT = (): MqttClient => {
  const MQTT_URL = process.env.MQTT_URL;
  const MQTT_USER = process.env.MQTT_USER;
  const MQTT_PASS = process.env.MQTT_PASS;

  if (!MQTT_URL || !MQTT_USER || !MQTT_PASS) {
    throw new Error('Missing MQTT environment variables');
  }

  mqttClient = mqtt.connect(MQTT_URL, {
    username: MQTT_USER,
    password: MQTT_PASS,
  });

  mqttClient.on('connect', () => {
    console.log('[MQTT Service] Connected');
   
    mqttClient?.subscribe('drone/+/telemetry');
    mqttClient?.subscribe('drone/+/status');

    mqttClient?.subscribe('station/+/telemetry');
    mqttClient?.subscribe('station/+/status');
    mqttClient?.subscribe('station/+/drones');
  });

  mqttClient.on('message', (topic, payload) => {
    if (onMessageCallback) {
      onMessageCallback(topic, payload);
    }
  });

  mqttClient.on('error', (err) => {
    console.error('[MQTT Service] Error:', err);
  });

  return mqttClient;
};

// Функция для получения активного клиента
export const getMqttClient = () => {
  if (!mqttClient) {
    throw new Error('MQTT client not initialized. Call connectMQTT first.');
  }
  return mqttClient;
};

// Утилита для отправки команд (используем её в роутах)
export const publishToMqtt = (topic: string, message: object | string) => {
  const client = getMqttClient();
  const payload = typeof message === 'string' ? message : JSON.stringify(message);
  
  client.publish(topic, payload, { qos: 1 }, (err) => {
    if (err) {
      console.error(`[MQTT] Failed to publish to ${topic}:`, err);
    } else {
      console.log(`[MQTT] Published to ${topic}:`, payload);
    }
  });
};