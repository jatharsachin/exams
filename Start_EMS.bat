@echo off
setlocal
title SPPU Exam Management System - Center 0234
cd /d "%~dp0"

echo ========================================================
echo SPPU Senior College Exam Management Terminal
echo Center: 0234 (Hon. Balasaheb Jadhav College, Ale)
echo ========================================================
echo.

if not exist "node_modules" (
  echo [1/3] Installing dependencies...
  call npm install
  if errorlevel 1 goto :error
) else (
  echo [1/3] Dependencies already installed.
)

set "NEED_BUILD=0"
if not exist ".next\BUILD_ID" set "NEED_BUILD=1"

if "%NEED_BUILD%"=="0" (
  powershell -NoProfile -ExecutionPolicy Bypass -Command "$build = (Get-Item '.next\BUILD_ID').LastWriteTimeUtc; $newer = Get-ChildItem -Recurse -File -Path 'src' -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTimeUtc -gt $build } | Select-Object -First 1; if ($newer) { exit 1 } else { exit 0 }"
  if errorlevel 1 set "NEED_BUILD=1"
)

if "%NEED_BUILD%"=="1" (
  echo [2/3] Building production bundle...
  call npm run build
  if errorlevel 1 goto :error
) else (
  echo [2/3] Production build is up to date.
)

echo [3/3] Starting production server on http://localhost:3000 ...
start "" http://localhost:3000
call npm start
goto :eof

:error
echo.
echo ERROR: The application could not start.
echo Run Rebuild_EMS.bat once, then try Start_EMS.bat again.
pause
exit /b 1
