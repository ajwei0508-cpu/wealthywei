Set fso = CreateObject("Scripting.FileSystemObject")
Set sh  = CreateObject("WScript.Shell")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = scriptDir

' Pass through arguments (default: --open-app so double-clicking green heart opens cockpit)
extraArgs = "--open-app"
If WScript.Arguments.Count > 0 Then
  extraArgs = ""
  For i = 0 To WScript.Arguments.Count - 1
    If i > 0 Then extraArgs = extraArgs & " "
    extraArgs = extraArgs & WScript.Arguments(i)
  Next
End If

' Check Node.js availability
On Error Resume Next
rc = sh.Run("cmd /c where node >nul 2>&1", 0, True)
On Error GoTo 0

If rc <> 0 Then
  MsgBox "바른 데스크 실행에 필요한 Node.js가 설치되어 있지 않습니다." & vbCrLf & _
         "확인을 누르면 공식 다운로드 페이지가 열립니다. (LTS 버전 설치 후 다시 클릭해 주세요)", _
         vbExclamation, "바른 데스크 안내"
  sh.Run "https://nodejs.org/ko/download", 1, False
  WScript.Quit 1
End If

' Run Barun Desk silently without any black CMD window
cmdLine = "node.exe """ & scriptDir & "\barun-desk.mjs"" " & extraArgs
sh.Run cmdLine, 0, False
