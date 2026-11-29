# stop: audit-only. Never emit followup_message (avoids hook loops).
$ErrorActionPreference = 'SilentlyContinue'
$raw = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($raw)) {
  $raw = @($input) -join "`n"
}

$logDir = Join-Path (Get-Location) '.cursor\hooks'
if (-not (Test-Path -LiteralPath $logDir)) {
  New-Item -ItemType Directory -Path $logDir -Force | Out-Null
}
$logPath = Join-Path $logDir 'last-stop.json'
if (-not [string]::IsNullOrWhiteSpace($raw)) {
  Set-Content -LiteralPath $logPath -Value $raw -Encoding UTF8
} else {
  Set-Content -LiteralPath $logPath -Value '{"status":"unknown"}' -Encoding UTF8
}

# Empty object: no followup_message => no auto-continue loop
Write-Output '{}'
exit 0
