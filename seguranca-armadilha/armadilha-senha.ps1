# ============================================================================
#  ARMADILHA DE SENHA (canary / honeytoken) - detecta quem abrir o arquivo-isca
#  Uso:  clique com o botao direito > "Executar com o PowerShell"
#  Pode pedir elevacao (UAC) uma vez: aceite, e' preciso para ativar a
#  auditoria de acesso a arquivos do Windows.
# ============================================================================
param(
    [string[]]$Pastas = @(
        "$env:USERPROFILE\Desktop",
        "$env:USERPROFILE\Documents",
        "D:\Copia de Arquivos importantes\Projetos Ti\civitas",
        "D:\Copia de Arquivos importantes\Projetos Ti\Chaveiro em Santo André _ Chaveiro Senador - Serviços Residenciais e Automotivos"
    ),
    [string]$NomeArquivo = "password.txt"
)

$ErrorActionPreference = "Stop"

# --- precisa ser administrador (para ligar o rastreamento de acesso) ---
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltinRole]::Administrator)
if (-not $admin) {
    $args = "-NoExit -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Pastas `"$($Pastas -join ';')`" -NomeArquivo `"$NomeArquivo`""
    Start-Process powershell -Verb RunAs -ArgumentList $args
    exit
}

$pastaScripts = Join-Path $env:LOCALAPPDATA "ArmadilhaSenha"
New-Item -ItemType Directory -Path $pastaScripts -Force | Out-Null
$logPath = Join-Path $pastaScripts "alertas.log"

# --- 1) liga o rastreamento de "ultimo acesso" (desligado por padrao no Windows) ---
fsutil behavior set disablelastaccess 0 | Out-Null

# --- 2) cria a(s) isca(s), convincente mas falsa ---
$conteudoIsca = @"
# contas antigas (nao uso mais no dia a dia, so guardei aqui por precaucao)
gmail antigo: eduardo.antigo99@gmail.com / S3nh@Antiga!2022
banco (conta desativada): usuario_antigo / Trab4lho#99
wifi de casa (trocada): CasaNet2G / minhaRedeAntiga123
"@

$caminhos = @()
foreach ($pasta in $Pastas) {
    if (-not (Test-Path $pasta)) { continue }
    $caminho = Join-Path $pasta $NomeArquivo
    Set-Content -Path $caminho -Value $conteudoIsca -Encoding UTF8
    # torna o arquivo discreto (nao aparece em listagens comuns do Explorer, mas um script que varre tudo encontra do mesmo jeito)
    attrib +H $caminho
    $caminhos += $caminho
}

if ($caminhos.Count -eq 0) {
    Write-Host "Nenhuma pasta valida encontrada. Nada foi criado." -ForegroundColor Red
    exit 1
}

# --- 3) grava a lista de iscas para o vigia usar ---
$caminhos | Set-Content -Path (Join-Path $pastaScripts "iscas.txt") -Encoding UTF8

# --- 4) copia o script do vigia para o mesmo lugar ---
$vigiaOrigem = Join-Path $PSScriptRoot "vigia-senha.ps1"
$vigiaDestino = Join-Path $pastaScripts "vigia-senha.ps1"
if (Test-Path $vigiaOrigem) { Copy-Item $vigiaOrigem $vigiaDestino -Force }
else { Write-Host "AVISO: coloque vigia-senha.ps1 na mesma pasta deste script antes de rodar." -ForegroundColor Yellow }

# --- 5) registra o vigia para rodar sempre, escondido, ao ligar o Windows ---
$acao = New-ScheduledTaskAction -Execute "powershell.exe" `
    -Argument "-WindowStyle Hidden -ExecutionPolicy Bypass -File `"$vigiaDestino`""
$gatilho = New-ScheduledTaskTrigger -AtLogOn
$config = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Days 0) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName "ArmadilhaSenha-Vigia" -Action $acao -Trigger $gatilho -Settings $config -RunLevel Limited -Force | Out-Null

# --- 6) ja inicia agora, sem esperar o proximo login ---
Start-ScheduledTask -TaskName "ArmadilhaSenha-Vigia"

Write-Host ""
Write-Host "Pronto. Iscas criadas em:" -ForegroundColor Green
$caminhos | ForEach-Object { Write-Host "  - $_" }
Write-Host ""
Write-Host "O vigia ja esta rodando escondido e vai iniciar sozinho a cada login."
Write-Host "Alertas ficam registrados em: $logPath"
Write-Host "Para testar agora: abra um dos arquivos acima com o Bloco de Notas e aguarde ate 1 minuto."
