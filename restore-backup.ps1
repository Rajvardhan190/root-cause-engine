# ---------------------------------------------------------------------------
# Root Cause Engine - open (and optionally restore) an encrypted backup.
#
#   restore-backup.ps1 -File backups\rootcause-2026-10-31_1200.rcebak -Check
#       Decrypts it and reads the whole archive (every table's data) without
#       changing anything. backup.ps1 runs this after every backup.
#
#   restore-backup.ps1 -File backups\rootcause-2026-10-31_1200.rcebak
#       RESTORES it into the rootcause database, replacing the current data.
#       Stop the app first (STOP.bat). You'll be asked to type YES.
# ---------------------------------------------------------------------------
param(
    [Parameter(Mandatory = $true)][string]$File,
    [switch]$Check
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $root "secrets.local.ps1")
. (Join-Path $root "backup-crypto.ps1")

$bin = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin" -Directory -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1
$pgRestore = Join-Path $bin.FullName "pg_restore.exe"
$plain = Join-Path $env:TEMP ("rce-restore-" + [guid]::NewGuid().ToString("N") + ".dump")

try {
    Unprotect-BackupFile (Resolve-Path $File).Path $plain $env:BACKUP_SECRET

    if ($Check) {
        # The table of contents must list the data of every table...
        $toc = & $pgRestore --list $plain
        if ($LASTEXITCODE -ne 0) { throw "The archive can't be read." }
        $tables = @($toc | Select-String -Pattern ' TABLE DATA public ').Count
        # ...and the whole archive must convert to SQL (this reads every byte of every table).
        $sql = Join-Path $env:TEMP ("rce-restore-" + [guid]::NewGuid().ToString("N") + ".sql")
        & $pgRestore -f $sql $plain
        $ok = $LASTEXITCODE -eq 0
        $users = if ($ok) { @(Select-String -Path $sql -Pattern '^COPY public\.users ').Count } else { 0 }
        Remove-Item $sql -Force -ErrorAction SilentlyContinue
        if (-not $ok -or $tables -lt 10 -or $users -ne 1) { throw "The backup is incomplete ($tables tables)." }
        Write-Host "Restore check passed: the backup opens and contains $tables tables." -ForegroundColor Green
        exit 0
    }

    $answer = Read-Host "This REPLACES everything in the rootcause database with this backup. Type YES to continue"
    if ($answer -ne "YES") { Write-Host "Cancelled."; exit 1 }
    $env:PGPASSWORD = $env:DB_PASSWORD
    $dbUser = if ($env:DB_USERNAME) { $env:DB_USERNAME } else { "rce_app" }
    & $pgRestore -U $dbUser -h localhost -d rootcause --clean --if-exists --no-owner $plain
    if ($LASTEXITCODE -ne 0) { throw "pg_restore reported errors (see above)." }
    Write-Host "Restored. Start the app again with START.bat." -ForegroundColor Green
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
} finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    Remove-Item $plain -Force -ErrorAction SilentlyContinue
}
