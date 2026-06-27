#simulate_drone.py
import paho.mqtt.client as mqtt
import json
import time
import threading

# --- CONFIGURATION ---
MQTT_HOST = "mqtt.hitprovid.com"
MQTT_PORT = 1883
MQTT_USER = "dvdsholom@gmail.com"
MQTT_PASS = "pR46WU$78SAm"
DRONE_ID = "57c31257-f0a4-41a4-b825-eb0aef0c83a6"

TOPIC_COMMAND = f"drone/{DRONE_ID}/command"
TOPIC_TELEMETRY = f"drone/{DRONE_ID}/telemetry"

current_mission_points = []
is_flying = False

def get_intermediate_points(start_point, end_point, steps=15):
    lat_step = (end_point['lat'] - start_point['lat']) / steps
    lng_step = (end_point['lng'] - start_point['lng']) / steps
    points = []
    for i in range(1, steps + 1):
        points.append({
            'lat': start_point['lat'] + (lat_step * i),
            'lng': start_point['lng'] + (lng_step * i),
            'altitude': end_point.get('altitude', 30),
            'speed': end_point.get('speed', 10)
        })
    return points

def on_connect(client, userdata, flags, rc):
    if rc == 0:
        print("? Connected to MQTT Broker!")
        client.subscribe(TOPIC_COMMAND)
    else:
        print(f"? Connection failed: {rc}")

def on_message(client, userdata, msg):
    global current_mission_points, is_flying
    try:
        payload = json.loads(msg.payload.decode())
        command = payload.get("command")
        if command == "upload_mission":
            current_mission_points = payload.get("params", {}).get("waypoints", [])
            print(f"?? Mission uploaded: {len(current_mission_points)} points")
        
        elif command == "start_mission":
            if current_mission_points and not is_flying:
                print("?? Starting simulation in a new thread...")
                # ????????? ? ????????? ??????, ????? ?? ??????????? MQTT
                thread = threading.Thread(target=run_flight_simulation, args=(client,))
                thread.start()
            else:
                print("?? Cannot start: No mission or already flying.")
    except Exception as e:
        print(f"? Error in on_message: {e}")

def run_flight_simulation(client):
    global is_flying
    is_flying = True
    
    FREQUENCY_HZ = 30           
    SLEEP_TIME = 1.0 / FREQUENCY_HZ
    SEGMENT_DURATION = 8.0      
    
    STEPS_PER_SEGMENT = int(SEGMENT_DURATION * FREQUENCY_HZ) 

    try:
        prev_point = current_mission_points[0]
        for i, target_point in enumerate(current_mission_points):
            
            print(f"?? Target {i+1}/{len(current_mission_points)}")
            
            path = get_intermediate_points(prev_point, target_point, steps=STEPS_PER_SEGMENT)
            
            for step in path:
                telemetry = {
                    "droneId": DRONE_ID,
                    "lat": step['lat'],
                    "lng": step['lng'],
                    "altitude": step['altitude'],
                    "speed": step['speed'],
                    "battery": 92,
                    "status": "FLYING",
                    "current_wp": i
                }
                
                client.publish(TOPIC_TELEMETRY, json.dumps(telemetry))              
                time.sleep(SLEEP_TIME) 

            prev_point = target_point
    except Exception as e:
        print(f"? Error in simulation: {e}")
    finally:
        print("?? Mission Finished")
        is_flying = False

# --- MAIN ---
client = mqtt.Client()
client.username_pw_set(MQTT_USER, MQTT_PASS)
client.on_connect = on_connect
client.on_message = on_message

client.connect(MQTT_HOST, MQTT_PORT, 60)
client.loop_start()

print("?? Waiting for commands... (Press Ctrl+C to stop)")
try:
    while True:
        time.sleep(1)
except KeyboardInterrupt:
    print("?? Stopping...")
    client.loop_stop()
