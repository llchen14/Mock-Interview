Set ws = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)

exe = dir & "\node_modules\electron\dist\electron.exe"

If Not fso.FileExists(exe) Then
    MsgBox "Dependencies not installed. Please run the .bat file first.", 48, "Mock Interview"
Else
    tmp = fso.GetSpecialFolder(2) & "\_mi_launch.bat"
    Set f = fso.CreateTextFile(tmp, True, False)
    f.WriteLine "@echo off"
    f.WriteLine "set ""ELECTRON_RUN_AS_NODE="""
    f.WriteLine "cd /d """ & dir & """"
    f.WriteLine "start """" ""node_modules\electron\dist\electron.exe"" . --disable-gpu --no-sandbox"
    f.Close
    ws.Run tmp, 0, False
End If
