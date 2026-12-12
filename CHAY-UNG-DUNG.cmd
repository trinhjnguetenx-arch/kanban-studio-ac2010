@echo off
setlocal
cd /d "%~dp0"
set "KANBAN_NODE=node"
where node >nul 2>nul
if not errorlevel 1 goto ready
set "KANBAN_NODE=C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1209-1414-0_26.1209.1414.0_x64__3k8sg7r9htsxt\dependencies\node\bin\node.exe"
if exist "%KANBAN_NODE%" goto ready
echo Khong tim thay Node.js tren may nay.
echo Hay mo thu muc trong VS Code, bam chuot phai index.html va chon Open with Live Server.
echo Xem HUONG-DAN.txt de biet them.
pause
exit /b 1
:ready
echo Kanban Studio - mo Chrome tai http://127.0.0.1:5500
echo Giu cua so nay mo khi su dung. Nhan Ctrl+C de dung may chu.
"%KANBAN_NODE%" tools\serve.mjs
pause
