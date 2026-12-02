# =====================================================================
# Atualiza sozinho uma planilha do Excel que busca dados por consulta (Power Query / conexão com o ERP):
# abre o Excel escondido, faz o "Atualizar Tudo", espera as consultas terminarem, salva e fecha.
# Feito para a TIMELINE PEDIDOS na pasta das planilhas da tela Pedidos: depois de salva, o Nexofrete
# carrega a planilha na próxima leitura da pasta.
#
# Uso (normalmente pelo agendador do Windows, instalado por instalar-atualizacao-planilha.bat):
#   powershell -ExecutionPolicy Bypass -File atualizar-planilha-excel.ps1 -Arquivo "C:\Planilhas\Pedidos\TIMELINE PEDIDOS.xlsx"
#
# Precisa: Excel instalado neste computador e rodar com o mesmo usuário do Windows que já atualiza a planilha
# (as senhas da consulta ao ERP ficam guardadas no Excel desse usuário).
# Planilha aberta: se for no Excel deste usuário, atualiza e salva nela mesma (sem fechar); se for em outro computador, pula
# (anota no log e tenta na próxima vez). Trava ~$ esquecida pelo Excel é apagada.
# =====================================================================
param(
  [Parameter(Mandatory = $true)][string]$Arquivo,
  [int]$EsperaMaxSegundos = 900
)

$ErrorActionPreference = 'Stop'
$log = Join-Path (Split-Path -Parent $Arquivo) 'atualizacao-planilha.log'
function Anotar([string]$texto) {
  $linha = "{0:yyyy-MM-dd HH:mm:ss}  {1}" -f (Get-Date), $texto
  Add-Content -Path $log -Value $linha -Encoding UTF8
  Write-Output $linha
}

if (-not (Test-Path -LiteralPath $Arquivo)) { Anotar "ERRO: planilha não encontrada: $Arquivo"; exit 1 }

# Consultas em primeiro plano (o RefreshAll só volta quando terminar), atualiza e espera.
function Atualizar($wb, $excel) {
  foreach ($c in $wb.Connections) {
    try { $c.OLEDBConnection.BackgroundQuery = $false } catch { }
    try { $c.ODBCConnection.BackgroundQuery = $false } catch { }
  }
  $wb.RefreshAll()
  $excel.CalculateUntilAsyncQueriesDone()
  $limite = (Get-Date).AddSeconds($EsperaMaxSegundos)
  do {
    $rodando = $false
    foreach ($c in $wb.Connections) { try { if ($c.OLEDBConnection.Refreshing) { $rodando = $true } } catch { } }
    if ($rodando) { Start-Sleep -Seconds 2 }
  } while ($rodando -and (Get-Date) -lt $limite)
  if ($rodando) { throw "as consultas não terminaram em $EsperaMaxSegundos segundos" }
}

# Arquivo de trava (~$NOME.xlsx): o Excel cria ao abrir a planilha.
$trava = Join-Path (Split-Path -Parent $Arquivo) ('~$' + (Split-Path -Leaf $Arquivo))
if (Test-Path -LiteralPath $trava) {
  $emUso = $true
  try { $fs = [System.IO.File]::Open($trava, 'Open', 'ReadWrite', 'None'); $fs.Close(); $emUso = $false } catch { $emUso = $true }
  if (-not $emUso) {
    # Trava esquecida (o Excel fechou sem apagar): apaga e segue.
    Remove-Item -LiteralPath $trava -Force -ErrorAction SilentlyContinue
    Anotar 'Trava antiga (~$) apagada: a planilha não estava aberta.'
  } else {
    # Aberta no Excel deste usuário: atualiza e salva nela mesma, sem fechar.
    $xl = $null; $aberta = $null
    try { $xl = [System.Runtime.InteropServices.Marshal]::GetActiveObject('Excel.Application') } catch { $xl = $null }
    if ($xl) {
      $cheio = (Resolve-Path -LiteralPath $Arquivo).Path
      foreach ($w in $xl.Workbooks) { if ($w.FullName -ieq $cheio) { $aberta = $w } }
    }
    if ($aberta) {
      try {
        $inicio = Get-Date
        Atualizar $aberta $xl
        $aberta.Save()
        Anotar ("OK: planilha aberta no Excel atualizada e salva em {0} s ({1})." -f [int]((Get-Date) - $inicio).TotalSeconds, $Arquivo)
        exit 0
      } catch { Anotar ("ERRO na planilha aberta: " + $_.Exception.Message); exit 1 }
    }
    Anotar 'Pulado: a planilha está aberta em outro computador ou por outro usuário (feche-a para a atualização automática funcionar).'
    exit 0
  }
}

$excel = $null; $wb = $null
try {
  $inicio = Get-Date
  $excel = New-Object -ComObject Excel.Application
  $excel.Visible = $false
  $excel.DisplayAlerts = $false
  $excel.AskToUpdateLinks = $false
  $wb = $excel.Workbooks.Open($Arquivo, 0, $false)
  if ($wb.ReadOnly) { throw 'a planilha abriu só para leitura (está aberta em outro computador?)' }

  Atualizar $wb $excel

  $wb.Save()
  $seg = [int]((Get-Date) - $inicio).TotalSeconds
  Anotar "OK: planilha atualizada e salva em $seg s ($Arquivo)."
  exit 0
} catch {
  Anotar ("ERRO: " + $_.Exception.Message)
  exit 1
} finally {
  if ($wb) { try { $wb.Close($false) } catch { } ; [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($wb) }
  if ($excel) { try { $excel.Quit() } catch { } ; [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel) }
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
