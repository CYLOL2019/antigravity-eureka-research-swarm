#!/usr/bin/env pwsh
<#
.SYNOPSIS
  Install Eureka Research Swarm v2.0.0 across detected CLIs/IDEs globally
  or scoped to a specific workspace (-Workspace <dir>).
#>
param(
  [string]$Workspace = "",
  [Parameter(ValueFromRemainingArguments = $true)]
  [string[]]$RemainingArgs = @()
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js (>= 20) is required to run Eureka Research Swarm."
}

$ForwardArgs = @()
if ($Workspace) {
  $ForwardArgs += @("--workspace", $Workspace)
}
if ($RemainingArgs) {
  $ForwardArgs += $RemainingArgs
}

& node (Join-Path $RepoRoot "install.mjs") @ForwardArgs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
