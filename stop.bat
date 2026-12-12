@echo off
setlocal enabledelayedexpansion

set "PORT=5173"
set "STOPPED=0"

for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":%PORT% " ^| findstr "LISTENING"') do (
  taskkill /PID %%a /T /F >nul 2>&1
  set "STOPPED=1"
)

if "!STOPPED!"=="1" (
  echo Trap-Pik stopped.
) else (
  echo Trap-Pik is not running.
)
exit /b 0
