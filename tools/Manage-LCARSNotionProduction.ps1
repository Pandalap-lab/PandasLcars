# Offline enrollment tooling. Do not run until the separate production approval.
# Run with Windows PowerShell as the intended standard Windows user, not as admin.
[CmdletBinding(SupportsShouldProcess=$true, ConfirmImpact='High')]
param(
    [Parameter(Mandatory=$true)]
    [ValidateSet('Prepare','Activate','DiscardPending','RemoveLocal')]
    [string]$Action
)

$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Windows is required.' }
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal($identity)
if ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) -or
    $identity.IsSystem -or $env:USERNAME -ieq 'LCARS-Test' -or
    [IO.Path]::GetFileName($env:USERPROFILE) -ieq 'LCARS-Test') {
    throw 'Only the approved standard production Windows profile is allowed.'
}

$local = [Environment]::GetFolderPath([Environment+SpecialFolder]::LocalApplicationData)
if ([string]::IsNullOrWhiteSpace($local)) { throw 'Local AppData is required.' }
$folder = Join-Path $local 'PandaLcarsIntelligenceProduction'
$live = Join-Path $folder 'project-read.dpapi'
$pending = Join-Path $folder 'project-read.pending.dpapi'
if (!$PSCmdlet.ShouldProcess('LCARS Notion production credential (local profile only)', $Action)) { return }

function Assert-NoReparsePoint([string]$Path) {
    if ((Test-Path -LiteralPath $Path) -and
        ((Get-Item -LiteralPath $Path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Credential storage must not use a symbolic link or junction.'
    }
}
foreach ($path in @($folder, $live, $pending)) { Assert-NoReparsePoint $path }

if ($Action -eq 'Activate') {
    # Never overwrite the previous credential until the operator configured the
    # approved production digest and expiry. Replace is atomic on the same volume.
    if (!(Test-Path -LiteralPath $pending -PathType Leaf)) { throw 'No pending credential.' }
    if (Test-Path -LiteralPath $live -PathType Leaf) {
        [IO.File]::Replace($pending, $live, [NullString]::Value)
    } else {
        [IO.File]::Move($pending, $live)
    }
    Write-Output 'Local production credential activated. Verify the installed app now.'
    return
}
if ($Action -eq 'DiscardPending') {
    if (Test-Path -LiteralPath $pending -PathType Leaf) { [IO.File]::Delete($pending) }
    Write-Output 'Pending local credential removed; active local credential unchanged.'
    return
}
if ($Action -eq 'RemoveLocal') {
    foreach ($path in @($live, $pending)) {
        if (Test-Path -LiteralPath $path -PathType Leaf) { [IO.File]::Delete($path) }
    }
    Write-Output 'Local production credential removed. Revoke its digest on the production Worker separately.'
    return
}

Add-Type -AssemblyName System.Security
if (!(Test-Path -LiteralPath $folder -PathType Container)) {
    [IO.Directory]::CreateDirectory($folder) | Out-Null
}
Assert-NoReparsePoint $folder
$entropy = [Text.Encoding]::UTF8.GetBytes('PANDAs LCARS Notion project read / production / v1')
$random = New-Object byte[] 32
$clear = $null
$protected = $null
$sha = $null
$rng = $null
try {
    if (Test-Path -LiteralPath $pending -PathType Leaf) {
        throw 'A pending credential already exists. Finish or cancel that operation before preparing another.'
    }
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($random)
    $clear = [Text.Encoding]::ASCII.GetBytes([Convert]::ToBase64String($random).TrimEnd('=').Replace('+','-').Replace('/','_'))
    $protected = [Security.Cryptography.ProtectedData]::Protect($clear, $entropy, [Security.Cryptography.DataProtectionScope]::CurrentUser)
    $out = [IO.File]::Open($pending, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
    try { $out.Write($protected, 0, $protected.Length); $out.Flush($true) }
    finally { $out.Dispose() }
    $sha = [Security.Cryptography.SHA256]::Create()
    $digest = ([BitConverter]::ToString($sha.ComputeHash($clear))).Replace('-','').ToLowerInvariant()
    # Do not log, copy or send the raw credential or DPAPI file. Install only
    # this verifier digest as the separately approved production Worker secret.
    Write-Output "LCARS_CLIENT_SHA256=$digest"
} finally {
    if ($null -ne $rng) { $rng.Dispose() }
    if ($null -ne $sha) { $sha.Dispose() }
    [Array]::Clear($random, 0, $random.Length)
    if ($null -ne $clear) { [Array]::Clear($clear, 0, $clear.Length) }
    if ($null -ne $protected) { [Array]::Clear($protected, 0, $protected.Length) }
}
