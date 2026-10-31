# ---------------------------------------------------------------------------
# Root Cause Engine - database backup.
# Double-click BACKUP.bat (it runs this file), or let SCHEDULE-BACKUP.bat run
# it every day. It:
#   1. saves a full copy of the database (pg_dump),
#   2. ENCRYPTS it (AES-256 + HMAC, key from BACKUP_SECRET) into
#      backups\rootcause-<date>.rcebak and deletes the unencrypted copy,
#   3. checks the new backup really opens and is complete (a test restore
#      reading every table; see restore-backup.ps1 -Check),
#   4. copies it to BACKUP_COPY_DIR if set (e.g. your OneDrive / Google Drive
#      folder) so a lost or broken laptop doesn't take the backups with it,
#   5. keeps the newest 14 (in both places).
# To restore one (this REPLACES the current data): restore-backup.ps1 -File backups\<file>.rcebak
# ---------------------------------------------------------------------------

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $root "secrets.local.ps1")
. (Join-Path $root "backup-crypto.ps1")

$bin = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin" -Directory -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1
if (-not $bin) {
    Write-Host "PostgreSQL tools were not found. Is PostgreSQL installed in C:\Program Files\PostgreSQL?" -ForegroundColor Red
    exit 1
}
if (-not $env:BACKUP_SECRET) {
    Write-Host "Set BACKUP_SECRET in secrets.local.ps1 first (a long random phrase; keep a copy in a password manager)." -ForegroundColor Red
    exit 1
}

$folder = Join-Path $root "backups"
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$stamp = Get-Date -Format "yyyy-MM-dd_HHmm"
$plain = Join-Path $env:TEMP ("rootcause-" + $stamp + ".dump")
$file = Join-Path $folder ("rootcause-" + $stamp + ".rcebak")

$dbUser = if ($env:DB_USERNAME) { $env:DB_USERNAME } else { "rce_app" }
$env:PGPASSWORD = $env:DB_PASSWORD
try {
    & (Join-Path $bin.FullName "pg_dump.exe") -U $dbUser -h localhost -d rootcause -F c -f $plain
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $plain)) { throw "pg_dump failed. Is PostgreSQL running?" }
    Protect-BackupFile $plain $file $env:BACKUP_SECRET
} finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    Remove-Item $plain -Force -ErrorAction SilentlyContinue
}

# Prove the backup can be restored: decrypt it and read the whole archive.
& (Join-Path $root "restore-backup.ps1") -File $file -Check
if ($LASTEXITCODE -ne 0) {
    Write-Host "The new backup did NOT pass the restore check. Keep the previous backups!" -ForegroundColor Red
    exit 1
}

# Older unencrypted backups (from before encryption): encrypt them too, then remove the plain copy.
Get-ChildItem $folder -Filter "rootcause-*.dump" | ForEach-Object {
    $enc = [System.IO.Path]::ChangeExtension($_.FullName, ".rcebak")
    Protect-BackupFile $_.FullName $enc $env:BACKUP_SECRET
    Remove-Item $_.FullName -Force
    Write-Host "Encrypted an older backup: $(Split-Path $enc -Leaf)" -ForegroundColor Green
}

# Off the laptop.
if ($env:BACKUP_COPY_DIR) {
    if (Test-Path $env:BACKUP_COPY_DIR) {
        Copy-Item $file -Destination $env:BACKUP_COPY_DIR -Force
        Get-ChildItem $env:BACKUP_COPY_DIR -Filter "rootcause-*.rcebak" | Sort-Object Name -Descending |
            Select-Object -Skip 14 | Remove-Item -Force
        Write-Host "Copied to $env:BACKUP_COPY_DIR" -ForegroundColor Green
    } else {
        Write-Host "BACKUP_COPY_DIR ($env:BACKUP_COPY_DIR) doesn't exist; the backup is only on this laptop." -ForegroundColor Yellow
    }
} else {
    Write-Host "Tip: set BACKUP_COPY_DIR in secrets.local.ps1 (e.g. your OneDrive folder) to keep a copy off this laptop." -ForegroundColor Yellow
}

# Keep the newest 14.
Get-ChildItem $folder -Filter "rootcause-*.rcebak" | Sort-Object Name -Descending | Select-Object -Skip 14 |
    Remove-Item -Force

$size = [Math]::Round((Get-Item $file).Length / 1KB)
Write-Host "Backup saved, encrypted and checked: $file ($size KB)" -ForegroundColor Green
