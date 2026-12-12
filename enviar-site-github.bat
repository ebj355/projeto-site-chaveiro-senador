@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"

rem Envia o site desta pasta para o GitHub.
rem Segredos continuam de fora por causa do .gitignore
rem (chaveiro-dados, .env, bancos e backups).

set "REPO=https://github.com/ebj355/projeto-site-chaveiro-senador.git"
set "RAMO=master"

where git >nul 2>&1
if errorlevel 1 (
    echo Git nao foi encontrado. Instale o Git e tente de novo.
    pause
    exit /b 1
)

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
    echo Esta pasta nao e um repositorio Git.
    pause
    exit /b 1
)

git remote get-url origin >nul 2>&1
if errorlevel 1 (
    git remote add origin "%REPO%"
    if errorlevel 1 goto falha_remoto
    echo Pasta ligada a %REPO%
    goto preparar
)

for /f "delims=" %%U in ('git remote get-url origin') do set "ORIGIN=%%U"
if /I "%ORIGIN%"=="%REPO%" goto preparar
if /I "%ORIGIN%"=="https://github.com/ebj355/projeto-site-chaveiro-senador" goto preparar

echo O remoto origin aponta para:
echo   %ORIGIN%
echo Este arquivo so envia para:
echo   %REPO%
pause
exit /b 1

:preparar
git add -A
if errorlevel 1 goto falha_add

git diff --cached --quiet
if not errorlevel 1 goto sem_commit

echo.
set /p "MSG=Mensagem desta atualizacao: "
if "%MSG%"=="" set "MSG=Atualiza o site"
git commit -m "%MSG%"
if errorlevel 1 goto falha_commit
goto enviar

:sem_commit
echo Nenhuma alteracao nova para gravar.
echo Enviando o que ja estiver commitado e ainda nao estiver no GitHub.

:enviar
git fetch origin
if errorlevel 1 goto falha_envio

git rev-parse --verify origin/%RAMO% >nul 2>&1
if errorlevel 1 goto publicar

git merge-base HEAD origin/%RAMO% >nul 2>&1
if errorlevel 1 goto historias_diferentes

git merge-base --is-ancestor origin/%RAMO% HEAD
if errorlevel 1 goto github_na_frente

:publicar
git push -u origin %RAMO%
if errorlevel 1 goto falha_envio

echo.
echo Site enviado: https://github.com/ebj355/projeto-site-chaveiro-senador
pause
exit /b 0

:falha_remoto
echo Nao foi possivel ligar esta pasta ao GitHub.
pause
exit /b 1

:falha_add
echo Falha ao preparar os arquivos.
pause
exit /b 1

:falha_commit
echo O commit nao foi criado. Confira se o Git tem nome e e-mail configurados nesta maquina.
pause
exit /b 1

:historias_diferentes
echo.
echo O GitHub nao e uma continuacao desta pasta. Sao dois historicos separados.
echo Um git pull misturaria os dois sites. Nada foi enviado e nada foi apagado.
echo No GitHub ha commits que esta pasta nao tem, entre eles o banco SQL
echo do estacionamento e os testes e2e em servidor\ e testes\.
echo Para o GitHub passar a ser esta pasta, e preciso substituir o master de la.
echo Isso apaga aqueles commits no GitHub. So faca se tiver certeza.
pause
exit /b 1

:github_na_frente
echo.
echo O GitHub tem commits desta mesma linha que esta pasta ainda nao baixou.
echo Rode: git pull origin %RAMO%
echo Resolva o que conflitar e execute este arquivo de novo.
echo Nada foi forcado por cima do que ja esta no GitHub.
pause
exit /b 1

:falha_envio
echo.
echo O envio falhou. Entre no GitHub neste computador, se ainda nao entrou.
echo Nada foi forcado por cima do que ja esta no GitHub.
pause
exit /b 1
