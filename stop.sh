#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$ROOT_DIR/.trappik.pid"
PORT="${PORT:-5173}"

STOPPED=0

if [ -f "$PID_FILE" ]; then
  PID="$(cat "$PID_FILE")"
  if [ -n "$PID" ] && kill -0 "$PID" 2>/dev/null; then
    kill "$PID" 2>/dev/null || true
    STOPPED=1
  fi
  rm -f "$PID_FILE"
fi

PORT_PIDS="$(lsof -iTCP:"$PORT" -sTCP:LISTEN -t 2>/dev/null || true)"
if [ -n "$PORT_PIDS" ]; then
  for P in $PORT_PIDS; do
    kill "$P" 2>/dev/null || true
    STOPPED=1
  done
  sleep 0.5
  REMAINING="$(lsof -iTCP:"$PORT" -sTCP:LISTEN -t 2>/dev/null || true)"
  if [ -n "$REMAINING" ]; then
    for P in $REMAINING; do
      kill -9 "$P" 2>/dev/null || true
    done
  fi
fi

if [ "$STOPPED" -eq 1 ]; then
  echo "Trap-Pik stopped."
else
  echo "Trap-Pik is not running."
fi
