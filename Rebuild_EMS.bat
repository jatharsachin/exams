@echo off
setlocal
title SPPU Exam Management System - Rebuild
cd /d "%~dp0"

echo ========================================================
echo SPPU EMS - Clean rebuild (install + production build)
echo ========================================================
echo.

echo [1/2] Installing dependencies...
call npm install
if errorlevel 1 goto :error

echo [2/2] Building production bundle...
call npm run build
if errorlevel 1 goto :error

echo.
echo Rebuild complete. Run Start_EMS.bat to launch the application.
pause
exit /b 0

:error
echo.
echo ERROR: Rebuild failed. Read the messages above, fix the problem and retry.
pause
exit /b 1
