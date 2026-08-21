@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "npm_config_cache=%~dp0.npm-cache"
set "ELECTRON_CACHE=%~dp0.electron-cache"
set "ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/"
set "ELECTRON_RUN_AS_NODE="

if not exist "node_modules\electron\dist\electron.exe" (
    echo [First run] Downloading runtime, please wait...
    call npm install --no-audit --no-fund
)

start "" "node_modules\electron\dist\electron.exe" . --disable-gpu --no-sandbox
exit
