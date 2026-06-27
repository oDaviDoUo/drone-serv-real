#start_drone_logger.sh

MAX_RETRIES=30
COUNT=0

while [ ! -e /dev/ttyAMA0 ]; do
    if [ $COUNT -ge $MAX_RETRIES ]; then
        exit 1
    fi
    sleep 1
    COUNT=$((COUNT+1))
done

sleep 5

LOG_DIR="/home/dronerpi/logs/log_$(date +%Y-%m-%d_%H:%M)"
mkdir -p "$LOG_DIR"
cd "$LOG_DIR"

source /home/dronerpi/mav_final/bin/activate
python3 /home/dronerpi/mav_final/bin/mavproxy.py --master=/dev/ttyAMA0 --baudrate 921600 --daemon --nowait > startup_debug.log 2>&1 &