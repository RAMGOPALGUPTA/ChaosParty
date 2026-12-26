@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22.13 or newer, then reopen this launcher.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\vite.cmd" (
  call npm ci
  if errorlevel 1 goto fail
)
call npm run build
if errorlevel 1 goto fail
if not defined PORT set PORT=3000
echo Open http://localhost:%PORT% in your browser. Press Ctrl+C to stop.
node server.js
if not errorlevel 1 exit /b
:fail
echo Could not launch Chaos Party. Check the error above.
pause
exit /b 1
