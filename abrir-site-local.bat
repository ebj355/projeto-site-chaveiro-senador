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
    echo Python nao foi encontrado. Instale o Python para abrir o site localmente.
    pause
    exit /b 1
)

start "Chaveiro Senador - servidor local" /min /D "%~dp0" %PYTHON_CMD% -m http.server 4177 --bind 127.0.0.1
powershell -NoProfile -Command "$u='http://127.0.0.1:4177/chaveiro-em-santo-andre.html'; for($i=0;$i -lt 20;$i++){try{$r=Invoke-WebRequest -UseBasicParsing -Uri $u -TimeoutSec 1; if($r.StatusCode -eq 200){exit 0}}catch{}; Start-Sleep -Milliseconds 500}; exit 1"
if errorlevel 1 (
    echo O servidor local nao iniciou. Verifique se a porta 4177 esta livre.
    pause
    exit /b 1
)

set "URL=http://127.0.0.1:4177/chaveiro-em-santo-andre.html"
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"

if exist "%CHROME%" (
    start "" "%CHROME%" "%URL%"
) else (
    start "" "%URL%"
)
