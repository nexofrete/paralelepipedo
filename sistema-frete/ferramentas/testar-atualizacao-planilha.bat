@echo off
REM Testa a atualizacao automatica da planilha COM O EXCEL VISIVEL: da para ver se o Excel pede senha, permissao de
REM privacidade ou mostra algum erro na consulta ao ERP. O resultado tambem vai para atualizacao-planilha.log.
setlocal
set "SCRIPT=%~dp0atualizar-planilha-excel.ps1"
set /p "PLANILHA=Caminho completo da planilha (ex.: C:\Planilhas\Pedidos\TIMELINE PEDIDOS.xlsx): "
if not exist "%PLANILHA%" (
  echo Planilha nao encontrada: %PLANILHA%
  pause
  exit /b 1
)
echo Feche a planilha no Excel antes de continuar.
pause
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%" -Arquivo "%PLANILHA%" -Visivel
pause
