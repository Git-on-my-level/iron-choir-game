@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20 or newer is needed for MCP. Open PLAY.html to play offline without it.
  pause
  exit /b 1
)
node server\bridge.cjs
pause
