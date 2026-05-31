@echo off
setlocal

cd /d "%~dp0"

echo [db] Checking local MySQL on port 3306...
netstat -ano | findstr ":3306" | findstr "LISTENING" >nul
if errorlevel 1 (
  echo [db] No process is listening on 3306.
  echo [db] Please start your local MySQL service first.
  echo [db] Then run:
  echo      cd backend ^&^& npx tsx src/scripts/initDB.ts ^&^& npm run seed
  exit /b 1
)

echo [db] Local MySQL appears to be running on port 3306.
echo [db] Next step (first time only):
echo      cd backend ^&^& npx tsx src/scripts/initDB.ts ^&^& npm run seed

endlocal
