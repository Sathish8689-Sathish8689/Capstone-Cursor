# preToolUse: protect approved baselines unless one-shot approval marker exists.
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

$toolName = [string]$payload.tool_name
$toolInput = $payload.tool_input
$pathCandidates = @()

foreach ($prop in @('path', 'file_path', 'filePath', 'target_file')) {
  if ($null -ne $toolInput -and $toolInput.PSObject.Properties.Name -contains $prop) {
    $pathCandidates += [string]$toolInput.$prop
  }
}

# Dual-name protection: old + numbered leaves (prevents unprotected recreation of baselines).
$baselineLeaves = @(
  'requirements.md',
  '01-requirements.md',
  'architecture.md',
  '02-architecture.md'
)

$isBaseline = $false
foreach ($p in $pathCandidates) {
  if ([string]::IsNullOrWhiteSpace($p)) { continue }
  $leaf = [System.IO.Path]::GetFileName($p)
  if ($baselineLeaves -contains $leaf) {
    $isBaseline = $true
    break
  }
}

if (-not $isBaseline) {
  Write-Output '{"permission":"allow"}'
  exit 0
}

$marker = Join-Path (Get-Location) '.cursor\approvals\baseline-write.ok'
if (Test-Path -LiteralPath $marker) {
  Remove-Item -LiteralPath $marker -Force -ErrorAction SilentlyContinue
  Write-Output '{"permission":"allow","agent_message":"Baseline write allowed via one-shot marker; marker consumed."}'
  exit 0
}

$msg = "Approved baseline protected ($toolName). Create .cursor/approvals/baseline-write.ok after explicit human approval, then retry."
$obj = @{
  permission     = 'deny'
  user_message   = $msg
  agent_message  = $msg
} | ConvertTo-Json -Compress
Write-Output $obj
exit 0
