#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$ROOT_DIR/.trappik.pid"
LOG_FILE="$ROOT_DIR/.trappik.log"
PORT="${PORT:-5173}"

PORT_PIDS="$(lsof -iTCP:"$PORT" -sTCP:LISTEN -t 2>/dev/null || true)"

if [ -n "$PORT_PIDS" ]; then
  MAIN_PID="$(echo "$PORT_PIDS" | head -n 1)"
  echo "Status : RUNNING"
  echo "PID    : $MAIN_PID"
  echo "URL    : http://localhost:$PORT/"
  if [ -f "$LOG_FILE" ]; then
    echo "Log    : $LOG_FILE"
  fi
  exit 0
else
  if [ -f "$PID_FILE" ]; then
    rm -f "$PID_FILE"
  fi
  echo "Status : STOPPED (port $PORT is free)"
  exit 1
fi
