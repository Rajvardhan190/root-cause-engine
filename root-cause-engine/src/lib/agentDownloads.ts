/**
 * Builds a personal agent file for one machine, with its secret key and the
 * server address already filled in, entirely in the browser (the key is never
 * sent anywhere to do this). Two kinds:
 *
 *  - Windows: a .bat file with a small PowerShell program inside. Nothing to
 *    install. It can also add itself to Windows start-up so it keeps running
 *    in the background after a restart.
 *  - Linux / macOS (or any machine with Node.js): rce-agent.js.
 *
 * Both only SEND three percentages (CPU, memory, disk) every 30 seconds.
 */

/** Where agents should send their reports: the API's public address. */
export function serverAddress(): string {
  const configured = (import.meta.env.VITE_API_ORIGIN as string | undefined)?.trim();
  return (configured || window.location.origin).replace(/\/$/, "");
}

/** Safe inside a single-quoted PowerShell string. */
function ps(value: string): string {
  return value.replace(/'/g, "''");
}

/** A plain file name made from the machine name. */
export function fileSafe(name: string): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return base || "computer";
}

export function windowsAgent(key: string, url: string, machineName: string): string {
  const displayName = machineName.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 60) || "this computer";
  const lines = [
    "@echo off",
    `rem Root-Cause Engine agent for "${displayName.replace(/%/g, "")}".`,
    "rem Sends this computer's CPU, memory and disk use every 30 seconds. Nothing else.",
    "rem Double-click to start. To stop it starting with Windows: run this file with the word remove.",
    'set "RCE_SELF=%~f0"',
    'set "RCE_MODE=%~1"',
    "powershell -NoProfile -ExecutionPolicy Bypass -Command \"$s = Get-Content -LiteralPath $env:RCE_SELF -Raw; Invoke-Expression $s.Substring($s.IndexOf('#' + 'POWERSHELL'))\"",
    "if not \"%~1\"==\"run\" pause",
    "goto :eof",
    "#POWERSHELL",
    `$Key = '${ps(key)}'`,
    `$Url = '${ps(url)}'`,
    `$Name = '${ps(displayName)}'`,
    "$Mode = $env:RCE_MODE",
    "$Dir = Join-Path $env:LOCALAPPDATA 'RootCauseEngine'",
    "$Installed = Join-Path $Dir 'rce-agent.bat'",
    "$StopFlag = Join-Path $Dir 'stop'",
    "$Launcher = Join-Path ([Environment]::GetFolderPath('Startup')) 'RootCauseEngine-agent.vbs'",
    "try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch { }",
    "",
    "if ($Mode -eq 'remove') {",
    "  New-Item -ItemType Directory -Force -Path $Dir | Out-Null",
    "  Set-Content -Path $StopFlag -Value 'stop'",
    "  Remove-Item -Force -ErrorAction SilentlyContinue $Launcher",
    "  Remove-Item -Force -ErrorAction SilentlyContinue $Installed",
    "  Write-Host 'Removed: it no longer starts with Windows, and the background copy stops within 30 seconds.' -ForegroundColor Green",
    "  return",
    "}",
    "",
    "if ($Mode -ne 'run') {",
    "  Write-Host ''",
    "  Write-Host \"Root-Cause Engine: tracking $Name\" -ForegroundColor Cyan",
    "  Write-Host 'This sends only CPU, memory and disk use (three numbers) every 30 seconds.' -ForegroundColor DarkGray",
    "  $answer = Read-Host 'Keep tracking in the background, also after a restart? (Y/N)'",
    "  if ($answer -match '^[Yy]') {",
    "    New-Item -ItemType Directory -Force -Path $Dir | Out-Null",
    "    Remove-Item -Force -ErrorAction SilentlyContinue $StopFlag",
    "    Copy-Item -LiteralPath $env:RCE_SELF -Destination $Installed -Force",
    "    Set-Content -Path $Launcher -Encoding ASCII -Value ('CreateObject(\"WScript.Shell\").Run \"\"\"\" & \"' + $Installed + '\" & \"\"\"\" & \" run\", 0, False')",
    "    Start-Process -FilePath 'wscript.exe' -ArgumentList ('\"' + $Launcher + '\"')",
    "    Write-Host 'Done. It now runs in the background and starts with Windows. You can close this window.' -ForegroundColor Green",
    "    Write-Host 'To stop it: run this file again with the word remove (rce-agent.bat remove).' -ForegroundColor DarkGray",
    "    return",
    "  }",
    "  Write-Host 'Tracking while this window is open. A line appears every 30 seconds.' -ForegroundColor Green",
    "}",
    "",
    "Remove-Item -Force -ErrorAction SilentlyContinue $StopFlag",
    "while ($true) {",
    "  if (Test-Path $StopFlag) { Remove-Item -Force -ErrorAction SilentlyContinue $StopFlag; break }",
    "  try {",
    "    $cpu = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average",
    "    $os = Get-CimInstance Win32_OperatingSystem",
    "    $mem = 100 * (1 - $os.FreePhysicalMemory / $os.TotalVisibleMemorySize)",
    "    $disk = Get-CimInstance Win32_LogicalDisk -Filter (\"DeviceID='\" + $env:SystemDrive + \"'\")",
    "    $diskPct = if ($disk -and $disk.Size) { 100 * (1 - $disk.FreeSpace / $disk.Size) } else { $null }",
    "    $report = @{ memoryPercent = [math]::Round($mem, 1) }",
    "    if ($cpu -ne $null) { $report.cpuPercent = [math]::Round([double]$cpu, 1) }",
    "    if ($diskPct -ne $null) { $report.diskPercent = [math]::Round($diskPct, 1) }",
    "    Invoke-RestMethod -Method Post -Uri ($Url + '/api/ingest') -Headers @{ 'X-Api-Key' = $Key } -ContentType 'application/json' -Body ($report | ConvertTo-Json -Compress) -TimeoutSec 15 | Out-Null",
    "    if ($Mode -ne 'run') { Write-Host ((Get-Date -Format T) + '  sent  CPU ' + $report.cpuPercent + '%  memory ' + $report.memoryPercent + '%  disk ' + $report.diskPercent + '%') }",
    "  } catch {",
    "    if ($Mode -ne 'run') {",
    "      $status = $null; try { $status = [int]$_.Exception.Response.StatusCode } catch { }",
    "      if ($status -eq 401) { Write-Host 'The key was not accepted. Make a new download on the Metrics page.' -ForegroundColor Red }",
    "      else { Write-Host ((Get-Date -Format T) + '  could not reach ' + $Url + ' (will keep trying)') -ForegroundColor Yellow }",
    "    }",
    "  }",
    "  Start-Sleep -Seconds 30",
    "}",
    "",
  ];
  // Windows batch files need Windows line endings.
  return lines.join("\r\n");
}

/** The Node.js agent with the key and server filled in. */
export async function nodeAgent(key: string, url: string): Promise<string> {
  const res = await fetch("/downloads/rce-agent.js");
  if (!res.ok) throw new Error("Could not prepare the download.");
  const source = await res.text();
  return source
    .replace('const BUILT_IN_KEY = "";', `const BUILT_IN_KEY = ${JSON.stringify(key)};`)
    .replace('const BUILT_IN_URL = "";', `const BUILT_IN_URL = ${JSON.stringify(url)};`);
}

export function saveFile(content: string, fileName: string, type = "text/plain"): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
