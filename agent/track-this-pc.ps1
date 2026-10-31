# ---------------------------------------------------------------------------
# Track this computer's CPU, memory and disk on the Metrics page.
# Double-click TRACK-THIS-PC.bat (it runs this file).
#
# The first time, it asks for the secret key from the Metrics page
# ("Track this computer") and remembers it in agent\agent-key.local
# (private: never uploaded). Next time it just starts.
# To use a different key, run:  TRACK-THIS-PC.bat new
#
# Keep the window open (minimise it). Closing it stops the tracking.
# ---------------------------------------------------------------------------

param([string]$Mode = "")

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$keyFile = Join-Path $here "agent-key.local"
$server = if ($env:RCE_URL) { $env:RCE_URL } else { "http://localhost:8080" }

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "Node.js is needed (it runs the website too). Install it from nodejs.org, then try again." -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit 1
}

if ($Mode -eq "new" -and (Test-Path $keyFile)) {
    Remove-Item $keyFile -Force
}

if (-not (Test-Path $keyFile)) {
    Write-Host ""
    Write-Host "On the Metrics page, press 'Track this computer', copy the key, then paste it here." -ForegroundColor Cyan
    Write-Host "(Right-click in this window pastes.)" -ForegroundColor DarkGray
    $key = (Read-Host "Key").Trim()
    if ($key -notmatch '^rce_[A-Za-z0-9_\-]{10,}$') {
        Write-Host "That doesn't look like a key (it starts with rce_). Please try again." -ForegroundColor Red
        Read-Host "Press Enter to close"
        exit 1
    }
    Set-Content -Path $keyFile -Value $key -Encoding ascii -NoNewline
    Write-Host "Key saved. Next time just double-click TRACK-THIS-PC.bat." -ForegroundColor Green
} else {
    $key = (Get-Content $keyFile -Raw).Trim()
}

$host.UI.RawUI.WindowTitle = "Root Cause Engine - tracking this computer"
Write-Host ""
Write-Host "Tracking $env:COMPUTERNAME. Leave this window open (minimise it). Ctrl+C or closing it stops." -ForegroundColor Green
Write-Host "A line appears every 30 seconds: 200 means the report arrived." -ForegroundColor DarkGray
Write-Host ""
node (Join-Path $here "..\root-cause-engine\public\downloads\rce-agent.js") $key $server
Write-Host ""
Write-Host "Tracking stopped. If you saw 401, the key is wrong or was replaced: run 'TRACK-THIS-PC.bat new'." -ForegroundColor Yellow
Read-Host "Press Enter to close"
