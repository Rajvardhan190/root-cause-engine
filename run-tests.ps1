# Runs all backend tests with your private settings loaded.
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $root "secrets.local.ps1")
$env:JAVA_HOME = (java -XshowSettings:properties -version 2>&1 | Select-String '^\s*java\.home').Line.Split('=')[1].Trim()
Set-Location (Join-Path $root "server")
.\mvnw test
