@echo off
setlocal

cd /d "%~dp0frontend"

echo [frontend] Installing dependencies...
call npm install

echo [frontend] Starting dev server...
call npm run dev

endlocal
