@echo off
cd /d "%~dp0"
node setup.mjs seed || exit /b 1
if not exist .next\BUILD_ID call npm.cmd run build
call npm.cmd start
