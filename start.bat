@echo off
setlocal enabledelayedexpansion

set "PORT=5173"
set "ROOT_DIR=%~dp0"
set "LOG_FILE=%ROOT_DIR%.trappik.log"

for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":%PORT% " ^| findstr "LISTENING"') do (
  echo Trap-Pik is already running (PID: %%a^) at http://localhost:%PORT%/
  exit /b 0
)

cd /d "%ROOT_DIR%"

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
)

echo Starting Trap-Pik on http://localhost:%PORT%/ ...
start "Trap-Pik Server" /B cmd /c "npm run dev -- --port %PORT% --strictPort > "%LOG_FILE%" 2>&1"

timeout /t 2 /nobreak >nul
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":%PORT% " ^| findstr "LISTENING"') do (
  echo Trap-Pik started (PID: %%a^) -^> http://localhost:%PORT%/
  echo Logs: %LOG_FILE%
  exit /b 0
)

echo Started background process. Check %LOG_FILE% if http://localhost:%PORT%/ is not ready yet.
exit /b 0
