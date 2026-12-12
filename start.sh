#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$ROOT_DIR/.trappik.pid"
LOG_FILE="$ROOT_DIR/.trappik.log"
PORT="${PORT:-5173}"

is_listening() {
  lsof -iTCP:"$PORT" -sTCP:LISTEN -t >/dev/null 2>&1
}

if is_listening; then
  EXISTING_PID="$(lsof -iTCP:"$PORT" -sTCP:LISTEN -t | head -n 1)"
  echo "Trap-Pik is already running (PID: $EXISTING_PID) at http://localhost:$PORT/"
  exit 0
fi

cd "$ROOT_DIR"

if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  npm install
fi

echo "Starting Trap-Pik on http://localhost:$PORT/ ..."
nohup npm run dev -- --port "$PORT" --strictPort >"$LOG_FILE" 2>&1 &
SERVER_PID=$!
echo "$SERVER_PID" >"$PID_FILE"

for _ in $(seq 1 20); do
  if is_listening; then
    LISTEN_PID="$(lsof -iTCP:"$PORT" -sTCP:LISTEN -t | head -n 1)"
    echo "$LISTEN_PID" >"$PID_FILE"
    echo "Trap-Pik started (PID: $LISTEN_PID) -> http://localhost:$PORT/"
    echo "Logs: $LOG_FILE"
    exit 0
  fi
  sleep 0.25
done

echo "Failed to start Trap-Pik within timeout. Check $LOG_FILE for details."
exit 1
