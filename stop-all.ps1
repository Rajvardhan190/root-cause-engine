# Root Cause Engine - one-click stop (run via STOP.bat).
# Stops whatever is listening on the backend (8080) and frontend (5173, or
# 4173 in sharing mode) ports, and closes the share link if one is open.
# PostgreSQL is left running.

foreach ($port in 8080, 5173, 4173) {
    $listeners = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if ($listeners) {
        $listeners | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
        Write-Host "Stopped the program on port $port." -ForegroundColor Green
    } else {
        Write-Host "Nothing was running on port $port." -ForegroundColor Gray
    }
}
$tunnel = Get-Process cloudflared -ErrorAction SilentlyContinue
if ($tunnel) {
    $tunnel | Stop-Process -Force -ErrorAction SilentlyContinue
    Write-Host "Closed the share link." -ForegroundColor Green
}
Start-Sleep -Seconds 3
