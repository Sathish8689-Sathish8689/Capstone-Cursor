# beforeShellExecution: allow normal Git; ask for push/force/hard-reset; allow when user already approved in UI.
$ErrorActionPreference = 'Stop'
$raw = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($raw)) {
  $raw = @($input) -join "`n"
}
if ([string]::IsNullOrWhiteSpace($raw)) {
  Write-Output '{"permission":"allow"}'
  exit 0
}

try {
  $payload = $raw | ConvertFrom-Json
} catch {
  Write-Output '{"permission":"allow"}'
  exit 0
}

$command = [string]$payload.command
if ([string]::IsNullOrWhiteSpace($command)) {
  Write-Output '{"permission":"allow"}'
  exit 0
}

$needsAsk = $false
$userMsg = $null

if ($command -match '(?i)\bgit\s+push\b.*(--force|-f)\b' -or $command -match '(?i)\bgit\s+push\s+--force\b') {
  $needsAsk = $true
  $userMsg = 'Force-push requires explicit approval.'
} elseif ($command -match '(?i)\bgit\s+reset\s+--hard\b') {
  $needsAsk = $true
  $userMsg = 'git reset --hard requires explicit approval.'
} elseif ($command -match '(?i)\bgit\s+push\b') {
  $needsAsk = $true
  $userMsg = 'git push requires explicit approval (Agentic SDLC).'
}

if ($needsAsk) {
  $obj = @{
    permission     = 'ask'
    user_message   = $userMsg
    agent_message  = "$userMsg Command: $command"
  } | ConvertTo-Json -Compress
  Write-Output $obj
  exit 0
}

Write-Output '{"permission":"allow"}'
exit 0
