@echo off
title SPPU Exam Management System - Center 0234
echo ========================================================
echo Starting SPPU Senior College Exam Management Terminal...
echo Center: 0234 (Hon. Balasaheb Jadhav College, Ale)
echo ========================================================
cd /d "%~dp0"
start http://localhost:3000
npm run dev
pause
