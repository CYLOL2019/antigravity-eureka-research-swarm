#!/usr/bin/env pwsh
<#
.SYNOPSIS
  Losslessly uninstall Eureka Research Swarm v2.0.0 from global config or a specific workspace.
#>
param(
  [string]$Workspace = "",
  [Parameter(ValueFromRemainingArguments = $true)]
  [string[]]$RemainingArgs = @()
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js (>= 20) is required to run uninstall.mjs."
}

$ForwardArgs = @()
if ($Workspace) {
  $ForwardArgs += @("--workspace", $Workspace)
}
if ($RemainingArgs) {
  $ForwardArgs += $RemainingArgs
}

& node (Join-Path $RepoRoot "uninstall.mjs") @ForwardArgs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
