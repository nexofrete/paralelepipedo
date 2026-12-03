@echo off
REM =====================================================================
REM Agenda no Windows a atualizacao automatica da TIMELINE PEDIDOS (ou outra planilha com consulta ao ERP):
REM de tantos em tantos minutos, num horario do dia, o Windows abre o Excel escondido, faz o "Atualizar Tudo",
REM salva e fecha (ferramentas\atualizar-planilha-excel.ps1, rodado sem janela pelo atualizar-planilha-oculto.vbs). Rode este arquivo com o MESMO usuario que ja
REM atualiza a planilha no Excel (as senhas da consulta ficam no Excel dele) e no computador que tem o Excel.
REM Para tirar o agendamento: schtasks /Delete /TN "Nexofrete - Atualizar planilha" /F
REM =====================================================================
setlocal
set "SCRIPT=%~dp0atualizar-planilha-excel.ps1"
set "OCULTO=%~dp0atualizar-planilha-oculto.vbs"

echo.
echo Atualizacao automatica da planilha do ERP (Atualizar Tudo + Salvar)
echo.
set /p "PLANILHA=Caminho completo da planilha (ex.: C:\Planilhas\Pedidos\TIMELINE PEDIDOS.xlsx): "
if not exist "%PLANILHA%" (
  echo Planilha nao encontrada: %PLANILHA%
  pause
  exit /b 1
)
set /p "MINUTOS=De quantos em quantos minutos atualizar? [30]: "
if "%MINUTOS%"=="" set "MINUTOS=30"
set /p "INICIO=A partir de que horas (HH:MM)? [07:00]: "
if "%INICIO%"=="" set "INICIO=07:00"
set /p "DURACAO=Por quantas horas no dia (HH:MM)? [12:00]: "
if "%DURACAO%"=="" set "DURACAO=12:00"

schtasks /Create /F /TN "Nexofrete - Atualizar planilha" /SC DAILY /ST %INICIO% /RI %MINUTOS% /DU %DURACAO% /IT ^
  /TR "wscript.exe \"%OCULTO%\" \"%PLANILHA%\""
if errorlevel 1 (
  echo Nao foi possivel criar o agendamento.
  pause
  exit /b 1
)
echo.
echo Pronto: a planilha sera atualizada a cada %MINUTOS% minutos, das %INICIO% por %DURACAO% horas.
echo O resultado de cada atualizacao fica no arquivo atualizacao-planilha.log, na mesma pasta da planilha.
echo Testando agora uma vez...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%" -Arquivo "%PLANILHA%"
pause
