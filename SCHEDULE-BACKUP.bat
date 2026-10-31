@echo off
rem Double-click me ONCE to make Windows run the encrypted backup (BACKUP.bat) every day at 13:00.
rem If the laptop is off at that time, Windows runs it the next time it can.
rem To stop the daily backup later:  schtasks /Delete /TN "RootCauseEngine Backup" /F
schtasks /Create /TN "RootCauseEngine Backup" /SC DAILY /ST 13:00 /F ^
  /TR "powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"%~dp0backup.ps1\""
if %errorlevel%==0 (
  powershell -NoProfile -Command "Set-ScheduledTask -TaskName 'RootCauseEngine Backup' -Settings (New-ScheduledTaskSettingsSet -StartWhenAvailable) | Out-Null"
  echo Daily backup scheduled.
) else (
  echo Could not schedule the backup.
)
pause
