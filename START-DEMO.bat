@echo off
rem Double-click me to start the "Demo Shop" you can break on purpose.
rem It needs Node.js (already installed if the app runs). Close this window to stop it.
start "" "http://localhost:9000"
node "%~dp0demo\demo-shop.js"
pause
