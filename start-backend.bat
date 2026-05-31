@echo off
setlocal

cd /d "%~dp0backend"

echo [backend] Installing dependencies...
call npm install

echo [backend] Starting dev server...
call npm run dev

endlocal
