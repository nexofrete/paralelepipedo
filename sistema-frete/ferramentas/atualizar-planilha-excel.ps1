# =====================================================================
# Atualiza sozinho uma planilha do Excel que busca dados por consulta (Power Query / conexão com o ERP):
# abre o Excel escondido, atualiza cada consulta (esperando terminar), confere se elas foram mesmo atualizadas, salva e fecha.
# Se nenhuma consulta foi atualizada, NÃO salva e anota o motivo no log (atualizacao-planilha.log, na pasta da planilha).
# Feito para a TIMELINE PEDIDOS na pasta das planilhas da tela Pedidos: depois de salva, o Nexofrete
# carrega a planilha na próxima leitura da pasta.
#
# Uso (normalmente pelo agendador do Windows, instalado por instalar-atualizacao-planilha.bat):
#   powershell -ExecutionPolicy Bypass -File atualizar-planilha-excel.ps1 -Arquivo "C:\Planilhas\Pedidos\TIMELINE PEDIDOS.xlsx"
# Para ver o que acontece (o Excel aparece e mostra os avisos): acrescente -Visivel
#
# Precisa: Excel instalado neste computador e rodar com o mesmo usuário do Windows que já atualiza a planilha
# (as senhas da consulta ao ERP ficam guardadas no Excel desse usuário).
# Planilha aberta: se for no Excel deste usuário, atualiza e salva nela mesma (sem fechar); se for em outro computador, pula
# (anota no log e tenta na próxima vez). Trava ~$ esquecida pelo Excel é apagada.
# =====================================================================
param(
  [Parameter(Mandatory = $true)][string]$Arquivo,
  [int]$EsperaMaxSegundos = 900,
  [switch]$Visivel    # mostra o Excel enquanto atualiza (para ver se ele pede senha ou permissão)
)

$ErrorActionPreference = 'Stop'
$log = Join-Path (Split-Path -Parent $Arquivo) 'atualizacao-planilha.log'
function Anotar([string]$texto) {
  $linha = "{0:yyyy-MM-dd HH:mm:ss}  {1}" -f (Get-Date), $texto
  Add-Content -Path $log -Value $linha -Encoding UTF8
  Write-Output $linha
}

if (-not (Test-Path -LiteralPath $Arquivo)) { Anotar "ERRO: planilha não encontrada: $Arquivo"; exit 1 }

# Atualiza cada consulta, uma por vez e esperando terminar (o RefreshAll do Excel controlado por script volta na hora e a
# consulta pode continuar por trás ou ser cancelada ao salvar):
#  1) tabelas ligadas a uma consulta (ListObject.QueryTable, ex.: a view do ERP no SQL Server) e consultas antigas da planilha
#     (Worksheet.QueryTables): QueryTable.Refresh($false) só volta quando terminar; confere pela data da tabela (QueryTable.RefreshDate);
#  2) as conexões que não alimentam nenhuma dessas tabelas (Power Query, tabela dinâmica): Connection.Refresh().
# Se nada foi atualizado, não salva (lança o erro com o motivo). Devolve o resumo para o log.
function Atualizar($wb, $excel) {
  $erros = @(); $atualizadas = @(); $paradas = @(); $usadas = @{}
  $tabelas = @()
  foreach ($ws in $wb.Worksheets) {
    foreach ($lo in $ws.ListObjects) { $qt = $null; try { $qt = $lo.QueryTable } catch { }; if ($qt) { $tabelas += ,@($qt, ('{0}!{1}' -f $ws.Name, $lo.Name), $lo) } }
    foreach ($qt in $ws.QueryTables) { $tabelas += ,@($qt, ('{0}!{1}' -f $ws.Name, $qt.Name), $null) }
  }
  foreach ($t in $tabelas) {
    $qt = $t[0]; $nome = $t[1]; $lo = $t[2]
    $antes = $null; try { $antes = $qt.RefreshDate } catch { }
    try { $usadas[$qt.WorkbookConnection.Name] = $true } catch { }
    try {
      $qt.BackgroundQuery = $false
      [void]$qt.Refresh($false)
      $depois = $null; try { $depois = $qt.RefreshDate } catch { }
      $linhas = ''; if ($lo) { try { $linhas = ', {0} linhas' -f $lo.ListRows.Count } catch { } }
      if ($depois -and (-not $antes -or $depois -gt $antes)) { $atualizadas += ('{0} ({1:HH:mm:ss}{2})' -f $nome, $depois, $linhas) } else { $paradas += $nome }
    } catch { $erros += ('{0}: {1}' -f $nome, $_.Exception.Message) }
  }
  foreach ($c in @($wb.Connections)) {
    if ($usadas.ContainsKey($c.Name)) { continue }
    $antes = $null; try { $antes = $c.OLEDBConnection.RefreshDate } catch { try { $antes = $c.ODBCConnection.RefreshDate } catch { } }
    try { $c.OLEDBConnection.BackgroundQuery = $false } catch { }
    try { $c.ODBCConnection.BackgroundQuery = $false } catch { }
    try {
      $c.Refresh()
      $depois = $null; try { $depois = $c.OLEDBConnection.RefreshDate } catch { try { $depois = $c.ODBCConnection.RefreshDate } catch { } }
      if ($depois -and (-not $antes -or $depois -gt $antes)) { $atualizadas += ('{0} ({1:HH:mm:ss})' -f $c.Name, $depois) } else { $paradas += $c.Name }
    } catch { $erros += ('{0}: {1}' -f $c.Name, $_.Exception.Message) }
  }
  if (-not $tabelas.Count -and -not @($wb.Connections).Count) { $wb.RefreshAll(); $atualizadas += 'Atualizar Tudo' }
  $excel.CalculateUntilAsyncQueriesDone()
  $limite = (Get-Date).AddSeconds($EsperaMaxSegundos)
  do {
    $rodando = $false
    foreach ($t in $tabelas) { try { if ($t[0].Refreshing) { $rodando = $true } } catch { } }
    foreach ($c in @($wb.Connections)) { try { if ($c.OLEDBConnection.Refreshing) { $rodando = $true } } catch { } }
    if ($rodando) { Start-Sleep -Seconds 2 }
  } while ($rodando -and (Get-Date) -lt $limite)
  if ($rodando) { throw "as consultas não terminaram em $EsperaMaxSegundos segundos" }
  if ($erros.Count) { throw ("a consulta deu erro: " + ($erros -join ' | ')) }
  if (-not $atualizadas.Count) { throw ("nenhuma consulta foi atualizada (" + ($paradas -join ', ') + "). Rode ferramentas\testar-atualizacao-planilha.bat para ver o que o Excel pede (senha, privacidade).") }
  $resumo = "atualizadas: " + ($atualizadas -join ', ')
  if ($paradas.Count) { $resumo += "; sem mudar: " + ($paradas -join ', ') }
  return $resumo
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
        $resumo = Atualizar $aberta $xl
        $aberta.Save()
        Anotar ("OK: planilha aberta no Excel atualizada e salva em {0} s; {1}." -f [int]((Get-Date) - $inicio).TotalSeconds, $resumo)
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
  $excel.Visible = [bool]$Visivel
  $excel.DisplayAlerts = [bool]$Visivel
  $excel.AskToUpdateLinks = $false
  $wb = $excel.Workbooks.Open($Arquivo, 0, $false)
  if ($wb.ReadOnly) { throw 'a planilha abriu só para leitura (está aberta em outro computador?)' }

  $resumo = Atualizar $wb $excel

  $wb.Save()
  $seg = [int]((Get-Date) - $inicio).TotalSeconds
  Anotar "OK: planilha atualizada e salva em $seg s; $resumo."
  exit 0
} catch {
  Anotar ("ERRO: " + $_.Exception.Message)
  exit 1
} finally {
  if ($wb) { try { $wb.Close($false) } catch { } ; [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($wb) }
  if ($excel) { try { $excel.Quit() } catch { } ; [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel) }
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
