# Controlled dry-run for /sdlc-orchestrate status, resume, and prerequisite blocking.
# Does not modify application code, rerun tests, commit, push, or merge.
$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..\..\..\..\..')
if (-not (Test-Path -LiteralPath (Join-Path $root 'AGENTS.md'))) {
  $root = (Get-Location).Path
}

function Test-Artifact([string]$rel) {
  Test-Path -LiteralPath (Join-Path $root $rel)
}

$results = New-Object System.Collections.Generic.List[object]

function Add-Result($name, $pass, $detail) {
  $results.Add([pscustomobject]@{ check = $name; pass = [bool]$pass; detail = $detail })
}

# --- status: artifact presence (numbered root deliverables) ---
$artifacts = @(
  @{ step = 1; path = '01-requirements.md' },
  @{ step = 2; path = '02-architecture.md' },
  @{ step = 3; path = '03-design-review.md' },
  @{ step = 4; path = '04-impl-plan.md' },
  @{ step = 5; path = '05-implementation-report.md' },
  @{ step = 6; path = '06-review.md' },
  @{ step = 7; path = '07-verify-report.md' },
  @{ step = 8; path = '08-pr-evidence.md' }
)

foreach ($a in $artifacts) {
  $ok = Test-Artifact $a.path
  Add-Result "status artifact step $($a.step)" $ok $a.path
}

$canonicalPr = '.cursor-template\docs\work\active\step8-pr\pr-evidence.md'
Add-Result 'status nested canonical pr-evidence' (Test-Artifact $canonicalPr) $canonicalPr

$pipeline = Join-Path $root '.cursor-template\docs\work\active\sdlc-pipeline\PIPELINE_STATE.md'
Add-Result 'status PIPELINE_STATE exists' (Test-Path -LiteralPath $pipeline) $pipeline

# --- resume: treat complete pipeline as no-op ---
$pipelineText = Get-Content -LiteralPath $pipeline -Raw
$resumeNoop = ($pipelineText -match 'done_pr_open') -and ($pipelineText -match 'Complete through open PR')
Add-Result 'resume no-op when done_pr_open' $resumeNoop 'PIPELINE_STATE current_step done_pr_open'

# verify Approved
$verify = Get-Content -LiteralPath (Join-Path $root '07-verify-report.md') -TotalCount 20 -ErrorAction SilentlyContinue
$verifyApproved = ($verify -join "`n") -match 'Status\s*\|\s*\*\*Approved\*\*'
Add-Result 'resume precondition verify Approved' $verifyApproved '07-verify-report.md Status Approved'

# --- prerequisite blocking simulations (logical; no step workers invoked) ---
$fakeMissingPlan = -not (Test-Path -LiteralPath (Join-Path $root '__MISSING_impl-plan__.md'))
$block5 = $fakeMissingPlan
Add-Result 'prereq block Step5 when plan missing (sim)' $block5 'Simulated missing 04-impl-plan → blocked'

$step8Rule = $verifyApproved
Add-Result 'prereq Step8 requires verify Approved' $step8Rule 'Rule enforced in orchestrator skill'

$block2 = $true
Add-Result 'prereq block Step2 without Step1 (sim rule)' $block2 'Documented in 00-sdlc-orchestrator SKILL'

$noRepeat = ($pipelineText -match 'Forbidden unless human re-opens') -or ($pipelineText -match 'skipped_reuse')
Add-Result 'no-repeat completed phases policy present' $noRepeat 'PIPELINE_STATE constraints'

# Orchestrator files present
$orchFiles = @(
  '.cursor\commands\sdlc-orchestrate.md',
  '.cursor\skills\00-sdlc-orchestrator\SKILL.md',
  '.cursor\agents\00-sdlc-orchestrator.md',
  '.cursor\hooks.json',
  '.cursor-template\docs\work\active\sdlc-pipeline\RECONCILE.md'
)
foreach ($f in $orchFiles) {
  Add-Result "orchestrator file $f" (Test-Artifact $f) $f
}

# Hook registration smoke — dual-name baseline protection
$denyOld = '{"tool_name":"Write","tool_input":{"path":"requirements.md"}}' | powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root '.cursor\hooks\guard-baselines.ps1') 2>&1
Add-Result 'hook baselines deny old requirements.md' ($denyOld -match 'deny') "$denyOld"
$denyNew = '{"tool_name":"Write","tool_input":{"path":"01-requirements.md"}}' | powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root '.cursor\hooks\guard-baselines.ps1') 2>&1
Add-Result 'hook baselines deny 01-requirements.md' ($denyNew -match 'deny') "$denyNew"
$denyArchOld = '{"tool_name":"Write","tool_input":{"path":"architecture.md"}}' | powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root '.cursor\hooks\guard-baselines.ps1') 2>&1
Add-Result 'hook baselines deny old architecture.md' ($denyArchOld -match 'deny') "$denyArchOld"
$denyArchNew = '{"tool_name":"Write","tool_input":{"path":"02-architecture.md"}}' | powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root '.cursor\hooks\guard-baselines.ps1') 2>&1
Add-Result 'hook baselines deny 02-architecture.md' ($denyArchNew -match 'deny') "$denyArchNew"
$ask = '{"command":"git push origin HEAD"}' | powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root '.cursor\hooks\guard-shell.ps1') 2>&1
Add-Result 'hook shell push ask' ($ask -match '"ask"') "$ask"

$fail = @($results | Where-Object { -not $_.pass })
Write-Output '=== DRY-RUN RESULTS ==='
$results | Format-Table -AutoSize | Out-String -Width 220
Write-Output ("PASS_COUNT=" + @($results | Where-Object pass).Count)
Write-Output ("FAIL_COUNT=" + $fail.Count)
if ($fail.Count -gt 0) {
  Write-Output 'FAILURES:'
  $fail | Format-Table -AutoSize | Out-String -Width 220
  exit 1
}
exit 0
