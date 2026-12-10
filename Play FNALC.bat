@echo off
rem Double-click to play: starts a local web server for the game and opens it in your browser.
rem Close this window to stop the server.
title FNALC server
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found. Install it from https://www.python.org/downloads/ and tick "Add python.exe to PATH".
  pause
  exit /b 1
)

echo FNALC is running at http://localhost:8123/
echo Close this window to stop it.
rem Open the browser a moment after the server starts.
start "" /b cmd /c "ping -n 2 127.0.0.1 >nul & start "" http://localhost:8123/"
rem serve.py binds to 127.0.0.1 (only this computer) and stops the browser using stale cached code.
python serve.py 8123
if errorlevel 1 (
  echo.
  echo The server stopped. If it says the port is in use, FNALC is probably already running in another window.
  pause
)
