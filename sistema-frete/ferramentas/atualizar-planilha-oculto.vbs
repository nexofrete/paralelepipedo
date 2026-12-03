' Roda o atualizar-planilha-excel.ps1 SEM ABRIR JANELA (usado pelo agendamento "Nexofrete - Atualizar planilha").
' No Windows 11 o PowerShell abre no Terminal, que ignora o "-WindowStyle Hidden"; pelo wscript a janela nao aparece.
' Uso: wscript.exe atualizar-planilha-oculto.vbs "C:\caminho\TIMELINE PEDIDOS.xlsx"
If WScript.Arguments.Count < 1 Then WScript.Quit 1
Set sh = CreateObject("WScript.Shell")
pasta = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
aspas = Chr(34)
cmd = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File " & aspas & pasta & "\atualizar-planilha-excel.ps1" & aspas & " -Arquivo " & aspas & WScript.Arguments(0) & aspas
WScript.Quit sh.Run(cmd, 0, True)
