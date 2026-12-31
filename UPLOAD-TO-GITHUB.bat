@echo off
rem Double-click me to save your changes and upload them to GitHub.
rem It checks for passwords first and never uploads secrets.local.ps1 or backups.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0upload.ps1"
pause
