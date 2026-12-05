@echo off
setlocal

set "ROOT=%~dp0"
set "API_DIR=%ROOT%Beer_Spreadsheet"
set "FRONTEND_DIR=%ROOT%Beer_Spreadsheet_Frontend"
set "LOG_DIR=%ROOT%logs"
set "LOG_FILE=%LOG_DIR%\app.log"

echo "Starting Beer Spreadsheet dev environment..."

if not exist "%API_DIR%\manage.py" (
  echo "[ERROR] Could not find Django project at: %API_DIR%"
  pause
  exit /b 1
)

if not exist "%FRONTEND_DIR%\package.json" (
  echo "[ERROR] Could not find React project at: %FRONTEND_DIR%"
  pause
  exit /b 1
)

for /f "tokens=1,2 delims=." %%a in ('node -v 2^>nul') do (
  set "NODE_MAJOR=%%a"
  set "NODE_MINOR=%%b"
)

if not defined NODE_MAJOR (
  echo "[ERROR] Node.js is not installed or not available in PATH."
  echo "Install Node.js 20.19+ (or 22.12+) for this frontend."
  pause
  exit /b 1
)

set "NODE_MAJOR=%NODE_MAJOR:v=%"
if %NODE_MAJOR% LSS 20 (
  echo "[ERROR] Detected Node.js %NODE_MAJOR%.%NODE_MINOR% but this project uses Vite 8."
  echo "Vite 8 requires Node.js 20.19+ (or 22.12+)."
  echo "Please upgrade Node.js, then re-run start-dev.bat."
  pause
  exit /b 1
)

if %NODE_MAJOR% EQU 20 if %NODE_MINOR% LSS 19 (
  echo "[ERROR] Detected Node.js %NODE_MAJOR%.%NODE_MINOR% but this project uses Vite 8."
  echo "Vite 8 requires Node.js 20.19+ (or 22.12+)."
  echo "Please upgrade Node.js, then re-run start-dev.bat."
  pause
  exit /b 1
)

set "VENV_PY=%API_DIR%\env\Scripts\python.exe"

rem --- Python virtualenv: create on first run, then keep deps and DB schema current ---
if not exist "%VENV_PY%" (
  echo Creating Python virtualenv at %API_DIR%\env ...
  where py >nul 2>nul
  if errorlevel 1 (
    python -m venv "%API_DIR%\env"
  ) else (
    py -3 -m venv "%API_DIR%\env"
  )
  if not exist "%VENV_PY%" (
    echo [ERROR] Could not create the virtualenv. Is Python 3 installed and on PATH?
    pause
    exit /b 1
  )
)

echo Installing Python requirements...
"%VENV_PY%" -m pip install -q -r "%API_DIR%\requirements.txt"
if errorlevel 1 (
  echo [ERROR] pip install failed.
  pause
  exit /b 1
)

echo Applying database migrations...
"%VENV_PY%" "%API_DIR%\manage.py" migrate --noinput
if errorlevel 1 (
  echo [ERROR] Database migration failed.
  pause
  exit /b 1
)

if not exist "%LOG_DIR%" mkdir "%LOG_DIR%"
if not exist "%LOG_FILE%" type nul > "%LOG_FILE%"

set "API_CMD=cd /d "%API_DIR%" && "%VENV_PY%" manage.py runserver"
set "WEB_CMD=cd /d "%FRONTEND_DIR%" && if not exist node_modules npm install && npm run dev"

where wt >nul 2>nul
if %errorlevel%==0 (
  echo Launching servers and log tail as tabs in one Windows Terminal window...
  start "" wt -w 0 new-tab --title "Django API" cmd /k "%API_CMD%" ; new-tab --title "React Frontend" cmd /k "%WEB_CMD%" ; new-tab --title "App Log" powershell -NoExit -Command "Get-Content -Path '%LOG_FILE%' -Wait -Tail 30"
  goto :done
)

echo [WARN] Windows Terminal (wt) not found. Falling back to separate cmd windows.
start "Django API" cmd /k "%API_CMD%"
start "React Frontend" cmd /k "%WEB_CMD%"
start "App Log" powershell -NoExit -Command "Get-Content -Path '%LOG_FILE%' -Wait -Tail 30"

:done
echo.
echo Frontend: http://localhost:5173
echo API:      http://127.0.0.1:8000
