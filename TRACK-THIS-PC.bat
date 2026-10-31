@echo off
rem Double-click me to send this computer's CPU, memory and disk to the Metrics page.
rem First time: paste the key from the Metrics page ("Track this computer").
rem Use a different key: TRACK-THIS-PC.bat new
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0agent\track-this-pc.ps1" %1
