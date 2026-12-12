@echo off
cd /d "%~dp0"
where trail >nul 2>nul || call npm install -g @trailhq/trail-code
call trail build .
pause
