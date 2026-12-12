@echo off
setlocal EnableExtensions
cd /d "%~dp0"
if errorlevel 1 goto ERRO_PASTA

set "REPO=https://github.com/ebj355/projeto-site-chaveiro-senador.git"
set "LOG=%TEMP%\enviar_pro_github.log"

echo ===== Enviar projeto para o GitHub =====
echo.

where git >nul 2>nul
if errorlevel 1 goto SEM_GIT

git rev-parse --show-toplevel >nul 2>nul
if errorlevel 1 goto NAO_E_REPOSITORIO

for /f "delims=" %%A in ('git rev-parse --show-prefix') do set "PREFIXO=%%A"
if defined PREFIXO goto PASTA_INCORRETA

for /f "delims=" %%A in ('git ls-files -u') do set "CONFLITO=1"
if defined CONFLITO goto CONFLITOS

for /f "delims=" %%A in ('git branch --show-current') do set "BRANCH=%%A"
if not defined BRANCH goto SEM_BRANCH

set "URL_ATUAL="
for /f "delims=" %%A in ('git remote get-url origin 2^>nul') do set "URL_ATUAL=%%A"
if not defined URL_ATUAL goto CONFIGURAR_ORIGIN
if /I not "%URL_ATUAL%"=="%REPO%" goto ORIGIN_INCORRETO
goto MOSTRAR_STATUS

:CONFIGURAR_ORIGIN
echo Configurando o remote origin deste repositorio...
git remote add origin "%REPO%"
if errorlevel 1 goto ERRO_GIT

:MOSTRAR_STATUS
echo Repositorio: %REPO%
echo Branch local: %BRANCH%
echo.
git status --short
echo.
choice /C SN /N /M "Preparar as alteracoes para revisao? [S/N] "
if errorlevel 2 goto CANCELADO

rem Ignora saidas locais comuns; segredos e bancos tambem devem estar no .gitignore.
git add -A -- . ":(exclude)**/node_modules/**" ":(exclude)**/.env" ":(exclude)**/.env.*" ":(exclude)**/*.db" ":(exclude)**/*.sqlite" ":(exclude)**/*.bak" ":(exclude)backup-*.zip" ":(exclude)Claude outputs/**" ":(exclude)graft/**" ":(exclude)_backup-*/**" > "%LOG%" 2>&1
if errorlevel 1 goto ERRO_ADD

git diff --cached --check
if errorlevel 1 goto ERRO_CHECK

git diff --cached --quiet
if not errorlevel 1 goto ENVIAR_PENDENTES

echo.
echo Confira os arquivos preparados antes de confirmar:
git diff --cached --stat
echo.
choice /C SN /N /M "Criar commit com essas alteracoes? [S/N] "
if errorlevel 2 goto CANCELADO_PREPARADO

set "MSG="
set /p MSG=Mensagem do commit (Enter usa uma mensagem automatica):
if not defined MSG set "MSG=Atualizacao do site - %DATE% %TIME:~0,5%"

git commit -m "%MSG%"
if errorlevel 1 goto ERRO_COMMIT

:ENVIAR_PENDENTES
git ls-remote --exit-code --heads origin "%BRANCH%" > "%LOG%" 2>&1
set "RC=%ERRORLEVEL%"
if "%RC%"=="0" goto SINCRONIZAR
if "%RC%"=="2" goto PUSH
type "%LOG%"
goto ERRO_GIT

:SINCRONIZAR
echo.
echo Sincronizando com o GitHub...
git pull --rebase --autostash origin "%BRANCH%"
if errorlevel 1 goto ERRO_SINCRONIZAR

:PUSH
echo.
echo Enviando para o GitHub...
git push -u origin "%BRANCH%"
if errorlevel 1 goto ERRO_PUSH

echo.
echo ===== Envio concluido com sucesso! =====
goto FIM

:SEM_GIT
echo Git nao encontrado. Instale o Git para Windows e tente novamente.
goto ERRO

:NAO_E_REPOSITORIO
echo Esta pasta nao esta dentro de um repositorio Git.
goto ERRO

:PASTA_INCORRETA
echo Execute este arquivo na pasta raiz do repositorio.
goto ERRO

:CONFLITOS
echo Existem conflitos Git pendentes. Resolva-os antes de enviar.
git status --short
goto ERRO

:SEM_BRANCH
echo O repositorio esta sem uma branch selecionada (detached HEAD).
echo Mude para uma branch antes de enviar.
goto ERRO

:ORIGIN_INCORRETO
echo O remote origin aponta para outro repositorio:
echo %URL_ATUAL%
echo Esperado: %REPO%
echo Corrija o remote manualmente antes de enviar.
goto ERRO

:ERRO_PASTA
echo Nao foi possivel acessar a pasta deste arquivo.
goto ERRO

:ERRO_ADD
echo Erro ao preparar arquivos. Detalhes:
type "%LOG%"
goto ERRO

:ERRO_CHECK
echo Ha erros de whitespace nos arquivos preparados. Revise antes de enviar.
goto ERRO

:ERRO_COMMIT
echo Nao foi possivel criar o commit.
goto ERRO

:ERRO_SINCRONIZAR
echo Falha ao sincronizar. O push foi cancelado; confira conflitos ou conexao.
goto ERRO

:ERRO_PUSH
echo Falha no push. Confira a autenticacao e a mensagem do Git.
goto ERRO

:CANCELADO
echo Operacao cancelada. Nenhum arquivo foi preparado.
goto FIM

:CANCELADO_PREPARADO
echo Commit cancelado. Os arquivos continuam preparados para revisao.
goto FIM

:ERRO
echo.
echo ===== Envio nao concluido =====
goto FIM

:FIM
echo.
pause
endlocal
