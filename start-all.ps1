# ---------------------------------------------------------------------------
# Root Cause Engine - one-click start.
# Double-click START.bat (it runs this file). It will:
#   1. make sure PostgreSQL is running,
#   2. stop any old backend/frontend still holding the ports,
#   3. start the backend  (window 1)  and the frontend (window 2),
#   4. wait until both are ready, then open the app in your browser.
# Close the two black windows (or double-click STOP.bat) to stop everything.
#
# With -Share (double-click SHARE-ONLINE.bat) it starts in "sharing" mode
# instead, for showing the app to someone on their own laptop:
#   - safe settings: no reset codes on screen, no checks of local addresses;
#   - the fast production build of the website (port 4173);
#   - a free, temporary Cloudflare link (https://....trycloudflare.com) to
#     send them. It works while this laptop and the windows stay open.
# ---------------------------------------------------------------------------
param([switch]$Share)

$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$server = Join-Path $root "server"
$frontend = Join-Path $root "root-cause-engine"

function Say($text, $color = "Cyan") { Write-Host $text -ForegroundColor $color }

function Stop-Port($port) {
    Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
        ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
}

function Wait-Url($url, $seconds) {
    $deadline = (Get-Date).AddSeconds($seconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
            if ($r.StatusCode -ge 200) { return $true }
        } catch { }
        Start-Sleep -Seconds 2
    }
    return $false
}

Say "=== Root Cause Engine: starting ==="

# 1. PostgreSQL ------------------------------------------------------------
$pg = Get-Service -Name "postgresql*" -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $pg) {
    Say "PostgreSQL service not found. Is PostgreSQL installed?" "Red"
} elseif ($pg.Status -ne "Running") {
    Say "Starting PostgreSQL ($($pg.Name))..."
    try {
        Start-Service -Name $pg.Name -ErrorAction Stop
        Say "PostgreSQL started." "Green"
    } catch {
        Say "Could not start PostgreSQL (it needs Administrator rights)." "Red"
        Say "Right-click START.bat and choose 'Run as administrator', or start the service '$($pg.Name)' once from the Windows Services app." "Yellow"
    }
} else {
    Say "PostgreSQL is running." "Green"
}

# 2. Free the ports --------------------------------------------------------
Say "Stopping any old backend/frontend..."
Stop-Port 8080
Stop-Port 5173
Stop-Port 4173
Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue

# Sharing needs Cloudflare's free tunnel program; check before starting anything.
$cloudflared = $null
if ($Share) {
    $found = Get-Command cloudflared -ErrorAction SilentlyContinue
    if ($found) {
        $cloudflared = $found.Source
    } else {
        $cloudflared = @("${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe", "$env:ProgramFiles\cloudflared\cloudflared.exe",
            "$env:LOCALAPPDATA\Microsoft\WinGet\Links\cloudflared.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
    }
    if (-not $cloudflared) {
        Say "Sharing needs Cloudflare's free 'cloudflared' program, which isn't installed yet." "Yellow"
        Say "Install it once by running this in a terminal, then double-click SHARE-ONLINE.bat again:" "Yellow"
        Say "    winget install --id Cloudflare.cloudflared" "White"
        Read-Host "Press Enter to close"
        exit 1
    }
}

# 3. Environment -----------------------------------------------------------
# A wrong DB_PASSWORD from an old terminal would break the database login.
Remove-Item Env:DB_PASSWORD -ErrorAction SilentlyContinue

try {
    $javaHome = (java -XshowSettings:properties -version 2>&1 | Select-String '^\s*java\.home').Line.Split('=')[1].Trim()
    $env:JAVA_HOME = $javaHome
} catch {
    Say "Java was not found. Install a JDK first." "Red"
    Read-Host "Press Enter to close"
    exit 1
}

# Optional private settings (e.g. Razorpay test keys). Create secrets.local.ps1
# next to this file - see secrets.local.ps1.example. It is never uploaded anywhere.
$secrets = Join-Path $root "secrets.local.ps1"
if (Test-Path $secrets) {
    . $secrets
    Say "Loaded your private settings from secrets.local.ps1." "Green"
    if ($Share) {
        # Strangers can reach the app through the link: switch off the local-only conveniences.
        $env:RESET_CODE_IN_RESPONSE = "false"
        $env:ALLOW_PRIVATE_TARGETS = "false"
        Say "Sharing mode: reset codes are not shown on screen, and local addresses can't be checked." "Green"
    }
} else {
    Say "secrets.local.ps1 is missing. Copy secrets.local.ps1.example to secrets.local.ps1 and fill in DB_PASSWORD, JWT_SECRET and ALERT_SECRET." "Red"
    Read-Host "Press Enter to close"
    exit 1
}

# 4. Start backend + frontend in their own windows -------------------------
Say "Starting the backend (first start can take a minute)..."
Start-Process powershell -WorkingDirectory $server -ArgumentList @(
    "-NoExit", "-Command",
    "`$host.UI.RawUI.WindowTitle='Root Cause Engine - BACKEND'; .\mvnw spring-boot:run"
)

if (-not (Test-Path (Join-Path $frontend "node_modules"))) {
    Say "Installing frontend packages (first time only)..."
    Push-Location $frontend
    npm install
    Pop-Location
}

Say "Starting the frontend..."
if ($Share) {
    # The production build: faster for a visitor far away, and with its security policy on.
    $frontPort = 4173
    Start-Process powershell -WorkingDirectory $frontend -ArgumentList @(
        "-NoExit", "-Command",
        "`$host.UI.RawUI.WindowTitle='Root Cause Engine - FRONTEND (sharing)'; npm run build; npm run preview -- --port 4173 --strictPort"
    )
} else {
    $frontPort = 5173
    Start-Process powershell -WorkingDirectory $frontend -ArgumentList @(
        "-NoExit", "-Command",
        "`$host.UI.RawUI.WindowTitle='Root Cause Engine - FRONTEND'; npm run dev"
    )
}

# 5. Wait, then open the browser ------------------------------------------
Say "Waiting for the backend..."
$backendOk = Wait-Url "http://localhost:8080/api/health" 180
if ($backendOk) { Say "Backend is ready." "Green" } else { Say "Backend did not answer in time. Check the BACKEND window for errors." "Red" }

Say "Waiting for the frontend..."
$frontendOk = Wait-Url "http://localhost:$frontPort" 180
if ($frontendOk) { Say "Frontend is ready." "Green" } else { Say "Frontend did not answer in time. Check the FRONTEND window for errors." "Red" }

if (-not ($backendOk -and $frontendOk)) {
    Say "Something did not start. Read the red text in the two windows." "Yellow"
} elseif (-not $Share) {
    Start-Process "http://localhost:5173"
    Say "All done. The app is open in your browser." "Green"
} else {
    # 6. The public link ------------------------------------------------------
    Say "Opening the share link (Cloudflare)..."
    $log = Join-Path $env:TEMP "rce-share-link.log"
    Remove-Item $log -ErrorAction SilentlyContinue
    Start-Process powershell -ArgumentList @(
        "-NoExit", "-Command",
        # --logfile instead of capturing the output: cloudflared writes its normal messages to the
        # error stream, which PowerShell would otherwise paint red as if something were wrong.
        "`$host.UI.RawUI.WindowTitle='Root Cause Engine - SHARE LINK (close to stop sharing)'; & '$cloudflared' tunnel --no-autoupdate --logfile '$log' --url http://localhost:4173"
    )
    $link = $null
    $deadline = (Get-Date).AddSeconds(60)
    while (-not $link -and (Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 2
        if (Test-Path $log) {
            $m = Select-String -Path $log -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -AllMatches | Select-Object -First 1
            if ($m) { $link = $m.Matches[0].Value }
        }
    }
    if ($link) {
        try { Set-Clipboard -Value $link } catch { }
        Say ""
        Say "=====================================================================" "Green"
        Say "  Send this link (it is already copied, just paste it):" "Green"
        Say "  $link" "White"
        Say ""
        Say "  Tell them to click 'Explore the live demo' (no account needed)," "Green"
        Say "  or to sign up for their own free trial." "Green"
        Say "  It works while this laptop is on and the windows stay open." "Green"
        Say "  To stop sharing: close the SHARE LINK window (or run STOP.bat)." "Green"
        Say "=====================================================================" "Green"
        Start-Process $link
        Read-Host "Press Enter to close this window (sharing keeps running)"
    } else {
        Say "The share link didn't come up. Look at the SHARE LINK window for the reason (internet connection?)." "Red"
        Read-Host "Press Enter to close"
    }
}

Start-Sleep -Seconds 4
