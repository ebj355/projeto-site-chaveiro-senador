@echo off
setlocal EnableExtensions
cd /d "%~dp0"
if errorlevel 1 goto ERRO_PASTA

set "REPO=https://github.com/ebj355/projeto-site-chaveiro-senador.git"
set "LOG=%TEMP%\enviar_pro_github.log"

echo ===== Enviando o site para o GitHub =====
echo.

where git >nul 2>nul
if errorlevel 1 goto SEM_GIT

git rev-parse --show-toplevel >nul 2>nul
if errorlevel 1 goto NAO_E_REPOSITORIO

set "PREFIXO="
for /f "delims=" %%A in ('git rev-parse --show-prefix') do set "PREFIXO=%%A"
if defined PREFIXO goto PASTA_INCORRETA

set "CONFLITO="
for /f "delims=" %%A in ('git ls-files -u') do set "CONFLITO=1"
if defined CONFLITO goto CONFLITOS

set "BRANCH="
for /f "delims=" %%A in ('git branch --show-current') do set "BRANCH=%%A"
if not defined BRANCH goto SEM_BRANCH

set "URL_ATUAL="
for /f "delims=" %%A in ('git remote get-url origin 2^>nul') do set "URL_ATUAL=%%A"
if not defined URL_ATUAL git remote add origin "%REPO%"
if defined URL_ATUAL git remote set-url origin "%REPO%"

echo Branch: %BRANCH%
echo.

rem Prepara tudo, menos segredos, bancos, backups e pastas temporarias.
git add -A -- . ":(exclude)**/node_modules/**" ":(exclude)**/.env" ":(exclude)**/.env.*" ":(exclude)**/*.db" ":(exclude)**/*.sqlite" ":(exclude)**/*.sqlite-*" ":(exclude)**/*.bin" ":(exclude)**/*.cifrado" ":(exclude)**/*.log" ":(exclude)**/*.bak" ":(exclude)**/chaveiro-dados/**" ":(exclude)chaveiro-dados/**" ":(exclude).claude/settings.local.json" ":(exclude)backup-*.zip" ":(exclude)_backup-*/**" > "%LOG%" 2>&1
if errorlevel 1 goto ERRO_ADD

git diff --cached --quiet
if errorlevel 1 (
  echo Criando commit...
  git commit -q -m "Atualizacao do site - %DATE% %TIME:~0,5%"
  if errorlevel 1 goto ERRO_COMMIT
) else (
  echo Nenhuma alteracao nova. Enviando o que estiver pendente...
)

git ls-remote --exit-code --heads origin "%BRANCH%" > "%LOG%" 2>&1
set "RC=%ERRORLEVEL%"
if "%RC%"=="0" goto SINCRONIZAR
if "%RC%"=="2" goto PUSH
type "%LOG%"
goto ERRO_PUSH

:SINCRONIZAR
echo Sincronizando com o GitHub...
git pull --rebase --autostash origin "%BRANCH%"
if errorlevel 1 goto ERRO_SINCRONIZAR

:PUSH
echo Enviando...
git push -u origin "%BRANCH%"
if errorlevel 1 goto ERRO_PUSH

echo.
echo ===== Pronto! Site enviado com sucesso =====
timeout /t 5 >nul
goto FIM

:SEM_GIT
echo Git nao encontrado. Instale o Git para Windows.
goto ERRO
:NAO_E_REPOSITORIO
echo Esta pasta nao e um repositorio Git.
goto ERRO
:PASTA_INCORRETA
echo Coloque este arquivo na pasta principal do projeto.
goto ERRO
:CONFLITOS
echo Existem conflitos pendentes. Resolva antes de enviar.
git status --short
goto ERRO
:SEM_BRANCH
echo Nenhuma branch selecionada. Rode: git checkout master
goto ERRO
:ERRO_PASTA
echo Nao foi possivel acessar a pasta.
goto ERRO
:ERRO_ADD
echo Erro ao preparar arquivos:
type "%LOG%"
goto ERRO
:ERRO_COMMIT
echo Nao foi possivel criar o commit.
goto ERRO
:ERRO_SINCRONIZAR
echo Falha ao sincronizar. Nada foi enviado. Confira conflitos ou internet.
goto ERRO
:ERRO_PUSH
echo Falha no envio. Confira a internet e o login do GitHub.
goto ERRO

:ERRO
echo.
echo ===== NAO FOI ENVIADO =====
pause

:FIM
endlocal
