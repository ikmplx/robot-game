@echo off
setlocal
cd /d "%~dp0"

where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo Node.js with npm was not found in PATH.
  echo Install Node.js 22.12 or newer, then run this script again.
  pause
  exit /b 1
)

echo Restoring dependencies and building dist...
call npm.cmd run rebuild:dist
if errorlevel 1 (
  echo.
  echo Setup failed. Review the output above and try again.
  pause
  exit /b 1
)

echo.
echo Setup complete. Run start-server.cmd to open the built game locally.
pause
