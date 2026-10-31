@echo off
rem Double-click me to save a copy of the database into the "backups" folder.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0backup.ps1"
pause
