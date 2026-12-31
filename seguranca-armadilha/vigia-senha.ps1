# ============================================================================
#  VIGIA DA ARMADILHA DE SENHA - roda escondido, dispara alerta quando alguem
#  abre um dos arquivos-isca. Nao mexer: e' chamado sozinho pela tarefa
#  agendada "ArmadilhaSenha-Vigia".
# ============================================================================
Add-Type -AssemblyName System.Windows.Forms

$pastaScripts = Join-Path $env:LOCALAPPDATA "ArmadilhaSenha"
$logPath = Join-Path $pastaScripts "alertas.log"
$iscas = Get-Content (Join-Path $pastaScripts "iscas.txt") -ErrorAction SilentlyContinue
if (-not $iscas) { exit }

$ultimoAcesso = @{}
foreach ($isca in $iscas) {
    if (Test-Path $isca) { $ultimoAcesso[$isca] = (Get-Item $isca -Force).LastAccessTime }
}

function Disparar-Alerta([string]$caminho) {
    $quando = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $processos = (Get-Process | Sort-Object CPU -Descending | Select-Object -First 8 -ExpandProperty ProcessName) -join ", "
    "$quando | ARMADILHA ABERTA: $caminho | processos ativos no momento: $processos" | Add-Content -Path $logPath -Encoding UTF8

    [console]::beep(1000, 400); [console]::beep(1000, 400); [console]::beep(1000, 400)
    [System.Windows.Forms.MessageBox]::Show(
        "O arquivo-isca abaixo foi aberto agora. Se nao foi voce, alguem (programa, IA ou pessoa) esta bisbilhotando seus arquivos:`n`n$caminho`n`nHorario: $quando",
        "ALERTA - possivel invasao",
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Error
    ) | Out-Null
}

while ($true) {
    foreach ($isca in $iscas) {
        if (-not (Test-Path $isca)) { continue }
        $atual = (Get-Item $isca -Force).LastAccessTime
        if ($ultimoAcesso.ContainsKey($isca) -and $atual -gt $ultimoAcesso[$isca]) {
            Disparar-Alerta $isca
        }
        $ultimoAcesso[$isca] = $atual
    }
    Start-Sleep -Seconds 20
}
