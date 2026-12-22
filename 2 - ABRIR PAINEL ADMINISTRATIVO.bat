@echo off
setlocal
cd /d "%~dp0"
set "PYTHON_CMD="
where py >nul 2>nul
if not errorlevel 1 set "PYTHON_CMD=py"
if not defined PYTHON_CMD (
    where python >nul 2>nul
    if not errorlevel 1 set "PYTHON_CMD=python"
)
if not defined PYTHON_CMD (
    echo Python nao foi encontrado. Instale o Python para abrir o painel localmente.
    pause
    exit /b 1
)
start "Chaveiro Senador - servidor local" /min /D "%~dp0" %PYTHON_CMD% -m http.server 4177 --bind 127.0.0.1
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:4177/admin/index.html"
