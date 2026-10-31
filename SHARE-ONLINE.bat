@echo off
rem Double-click me to show the app to someone far away, on their own laptop.
rem Starts everything in safe "sharing" mode and gives you a free temporary link
rem (https://....trycloudflare.com) to send them. Close the windows to stop sharing.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-all.ps1" -Share
