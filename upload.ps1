# Saves every change as one commit and uploads it to GitHub (run via UPLOAD-TO-GITHUB.bat).
#
#   1. shows what changed and asks for a short description,
#   2. stops if a private file, or a value from secrets.local.ps1, would be uploaded,
#   3. commits and uploads the main branch. It never overwrites anything on GitHub.
param([string]$Message)

$ErrorActionPreference = "Continue"
Set-Location (Split-Path -Parent $MyInvocation.MyCommand.Path)

function Say($text, $color = "Cyan") { Write-Host $text -ForegroundColor $color }
function Stop-Upload($text) { Say $text "Red"; exit 1 }

$branch = git branch --show-current
if ($branch -ne "main") {
    Stop-Upload "You are on the branch '$branch'. Only 'main' is uploaded: switch with 'git switch main' first."
}

# Is there something on GitHub that isn't on this computer?
git fetch --quiet origin main
if ($LASTEXITCODE -ne 0) { Stop-Upload "Could not reach GitHub. Check your internet connection and that you are signed in." }
if ([int](git rev-list --count "HEAD..origin/main") -gt 0) {
    Stop-Upload "GitHub has changes that aren't on this computer. Nothing was uploaded. Get them first with: git pull"
}

git add --all
$files = @(git diff --cached --name-only)
if ($files.Count -gt 0) {
    Say "Changed files:"
    git -c color.ui=always diff --cached --stat

    # Private files that must never leave this computer.
    $private = @($files | Where-Object { $_ -match '(^|/)(secrets\.local\.ps1|\.env[^/]*|backups/.*|[^/]*\.(rcebak|pem|p12|jks))$' })
    # Private values pasted into a normal file by accident.
    $leaks = @()
    if (Test-Path "secrets.local.ps1") {
        $added = (git diff --cached --unified=0 | Where-Object { $_ -match '^\+' }) -join "`n"
        foreach ($line in Get-Content "secrets.local.ps1") {
            if ($line -match '^\s*\$env:(\w*(SECRET|PASSWORD|KEY)\w*)\s*=\s*["''](.{6,})["'']') {
                if ($added.Contains($Matches[3])) { $leaks += $Matches[1] }
            }
        }
    }
    if ($private.Count -gt 0 -or $leaks.Count -gt 0) {
        git reset --quiet
        foreach ($p in $private) { Say "Private file: $p" "Yellow" }
        foreach ($l in $leaks) { Say "The value of $l is written in one of the changed files." "Yellow" }
        Stop-Upload "Nothing was uploaded, because private information would have been included."
    }

    if (-not $Message) { $Message = Read-Host "What did you change? (press Enter for a standard message)" }
    if (-not $Message) { $Message = "Update " + (Get-Date -Format "yyyy-MM-dd HH:mm") }
    # Sent as a file, so quotes in the message can't confuse the command.
    $note = [IO.Path]::GetTempFileName()
    [IO.File]::WriteAllText($note, $Message)
    git commit --quiet --file $note
    $saved = $LASTEXITCODE
    Remove-Item $note
    if ($saved -ne 0) { Stop-Upload "The changes could not be saved. Nothing was uploaded." }
}

if ([int](git rev-list --count "origin/main..HEAD") -eq 0) {
    Say "Everything is already on GitHub." "Green"
    exit 0
}
git push --quiet origin main
if ($LASTEXITCODE -ne 0) { Stop-Upload "The upload failed. Your changes are saved on this computer; try again later." }
Say "Uploaded to GitHub: $(git log -1 --format='%h %s')" "Green"
