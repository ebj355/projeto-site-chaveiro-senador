@echo off
setlocal
cd /d "%~dp0"
set "LOG=%TEMP%\envio_git.log"
set "RAMO=master"

echo ===== Enviar projeto para o GitHub =====
echo.

where git >nul 2>nul
if errorlevel 1 goto SEMGIT

rem --- Primeira vez: cria o repositorio local ---
if not exist ".git" git init
if not exist ".git" goto ERRO
if not exist ".git\HEAD" git symbolic-ref HEAD refs/heads/%RAMO% >nul 2>nul

rem --- Se sobrou um rebase travado de antes, cancela ---
if exist ".git\rebase-merge" git rebase --abort
if exist ".git\rebase-apply" git rebase --abort

rem --- Nome (so pergunta se ainda nao estiver configurado) ---
:NOME
set "GNOME="
for /f "delims=" %%A in ('git config user.name') do set "GNOME=%%A"
if defined GNOME goto EMAIL
set /p GNOME=Seu nome para aparecer nos commits: 
if not defined GNOME goto NOME
git config user.name "%GNOME%"

rem --- E-mail (so pergunta se ainda nao estiver configurado) ---
:EMAIL
set "GEMAIL="
for /f "delims=" %%A in ('git config user.email') do set "GEMAIL=%%A"
if defined GEMAIL goto REMOTO
set /p GEMAIL=Seu e-mail do GitHub: 
if not defined GEMAIL goto EMAIL
git config user.email "%GEMAIL%"

rem --- Endereco do repositorio (so pergunta na primeira vez) ---
:REMOTO
set "URL="
for /f "delims=" %%A in ('git remote get-url origin 2^>nul') do set "URL=%%A"
if defined URL goto COMMIT
echo.
echo Primeira vez neste projeto. Crie um repositorio vazio no GitHub e cole o endereco dele.
echo Exemplo: https://github.com/seu-usuario/seu-projeto.git
set /p URL=Endereco do repositorio: 
if not defined URL goto REMOTO
git remote add origin "%URL%"
if errorlevel 1 goto ERRO

rem --- Mensagem e commit ---
:COMMIT
echo.
set "MSG="
set /p MSG=Descreva a mudanca (ou aperte Enter para usar data e hora): 
if "%MSG%"=="" set "MSG=Atualizacao %date% %time:~0,5%"

rem --- 1o add: TODO arquivo que o Git ja conhece (alteracoes e arquivos apagados na pasta somem do GitHub tambem).
rem     2o add: arquivos novos do site. Ficam FORA de proposito: CLAUDE.md
rem     (configuracao pessoal do assistente) e tudo que o .gitignore barra
rem     (chaveiro-dados, .env, bancos, backups, graft e Claude outputs).
git -c core.safecrlf=false add -u -- . > "%LOG%" 2>&1
if errorlevel 1 goto ERRO_ADD
git -c core.safecrlf=false add -- .gitignore .githooks .github .htaccess .ignore README.md SEGURANCA.md sitemap.xml robots.txt package.json package-lock.json index.html orcamento.html politica-de-privacidade.html chaveiro-abc.html chaveiro-diadema.html chaveiro-em-santo-andre.html chaveiro-maua.html chaveiro-santo-andre.html chaveiro-sao-bernardo-do-campo.html abrir-site-local.bat "4 - ATUALIZAR MAPA DO CODIGO - trail.bat" "ENVIAR PRO GITHUB.bat" assets admin catalogo api imagens ferramentas testes >> "%LOG%" 2>&1
if errorlevel 1 goto ERRO_ADD
git diff --cached --quiet
if errorlevel 1 goto CRIAR_COMMIT
goto DEPOIS_COMMIT

:CRIAR_COMMIT
set "ARQUIVO_MSG=%TEMP%\chaveiro_commit_%RANDOM%.txt"
>"%ARQUIVO_MSG%" echo %MSG%
git commit -F "%ARQUIVO_MSG%" > "%LOG%" 2>&1
set "RC=%errorlevel%"
del /q "%ARQUIVO_MSG%" >nul 2>nul
type "%LOG%"
if not "%RC%"=="0" goto ERRO_COMMIT

:DEPOIS_COMMIT
git branch -M %RAMO% >nul 2>nul
if errorlevel 1 goto ERRO

rem --- Diferencia GitHub vazio de falha de rede/autenticacao ---
git ls-remote --exit-code --heads origin %RAMO% > "%LOG%" 2>&1
set "RC=%errorlevel%"
if "%RC%"=="0" goto PUXAR
if "%RC%"=="2" goto ENVIAR
type "%LOG%"
goto ERRO

:PUXAR
echo.
echo Sincronizando com o GitHub...
git pull --rebase --autostash origin %RAMO% > "%LOG%" 2>&1
set "RC=%errorlevel%"
type "%LOG%"
if "%RC%"=="0" goto ENVIAR
if exist ".git\rebase-merge" goto CONFLITO
if exist ".git\rebase-apply" goto CONFLITO
findstr /C:"unrelated histories" "%LOG%" >nul 2>&1
if not errorlevel 1 goto HISTORICO
goto ERRO

:CONFLITO
echo.
echo Conflito encontrado. Nenhuma versao sera sobrescrita automaticamente.
git rebase --abort
goto ERRO

:HISTORICO
echo.
echo O GitHub nao compartilha o historico desta pasta. Nenhuma versao sera sobrescrita automaticamente.
goto ERRO

:ENVIAR
echo.
git push -u origin %RAMO% > "%LOG%" 2>&1
set "RC=%errorlevel%"
type "%LOG%"
if not "%RC%"=="0" goto ERRO

echo.
echo ===== Terminado com sucesso! =====
goto FIM

:SEMGIT
echo O Git nao esta instalado. Baixe em https://git-scm.com/download/win e rode de novo.
goto FIM

:ERRO
echo.
echo ===== DEU ERRO. Leia a mensagem acima. =====
goto FIM

:ERRO_ADD
echo.
echo ===== O Git nao conseguiu preparar os arquivos permitidos =====
type "%LOG%"
goto ERRO

:ERRO_COMMIT
echo.
echo ===== O Git nao conseguiu criar o commit =====
goto ERRO

:FIM
echo.
pause
