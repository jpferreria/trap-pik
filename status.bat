@echo off
setlocal enabledelayedexpansion

set "PORT=5173"
set "FOUND=0"

for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":%PORT% " ^| findstr "LISTENING"') do (
  if "!FOUND!"=="0" (
    echo Status : RUNNING
    echo PID    : %%a
    echo URL    : http://localhost:%PORT%/
    set "FOUND=1"
  )
)

if "!FOUND!"=="0" (
  echo Status : STOPPED (port %PORT% is free^)
  exit /b 1
)
exit /b 0
