[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('Download', 'Upgrade')]
    [string] $Phase
)

$ErrorActionPreference = 'Stop'
$repository = 'Pandalap-lab/PandasLcars'
if ($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_OS -cne 'Windows' -or
    $env:GITHUB_REPOSITORY -ine $repository -or $env:GITHUB_EVENT_NAME -cne 'push' -or
    $env:GITHUB_REF -cne 'refs/heads/qa/0.6.24-exact-assets') {
    throw 'The verification is restricted to the dedicated GitHub-hosted Windows job.'
}

$sourceCommit = $env:LCARS_RELEASE_SOURCE_COMMIT
if ($sourceCommit -cnotmatch '^[a-f0-9]{40}$') {
    throw 'Set the exact lowercase Git commit in LCARS_RELEASE_SOURCE_COMMIT before starting this job.'
}

$baselineTag = 'v0.6.22'
$candidateTag = 'v0.6.24'
$setupFile = 'PandasLcars-Setup.exe'
$portableFile = 'PandasLcars-Windows-x64.zip'
$baselineHash = '61452e26a85785a90ade9bc0fa0b02197d3b0c75d6e61c7dff1770735d3a1106'
$candidateHash = '0425fc5c3819413df7e86ea894d0edf544eebc8682562a642d997803546f4ebd'
$portableHash = '8fd7e176b2814a4b36dcb3321a1acc46948034baa3cca7d8b5d7d4eccc076d94'
$runnerTemp = (Get-Item -LiteralPath $env:RUNNER_TEMP).FullName
$proofRoot = Join-Path $runnerTemp 'LCARS-0.6.24-exact-proof'
$baselineDir = Join-Path $proofRoot $baselineTag
$candidateDir = Join-Path $proofRoot $candidateTag
$baselineSetup = Join-Path $baselineDir $setupFile
$candidateSetup = Join-Path $candidateDir $setupFile
$candidatePortable = Join-Path $candidateDir $portableFile

function Assert-Sha256([string] $Path, [string] $Expected) {
    if ((Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash -ine $Expected) {
        throw "Unexpected SHA-256 for $(Split-Path -Path $Path -Leaf)."
    }
}

function Get-ReleaseMetadata([string] $Tag) {
    $result = & gh release view $Tag --repo $repository --json tagName,isDraft,isPrerelease,targetCommitish
    if ($LASTEXITCODE -ne 0) {
        throw "Cannot read release $Tag. The job token needs access to its draft assets."
    }

    return ($result | ConvertFrom-Json)
}

if ($Phase -ceq 'Download') {
    if ([string]::IsNullOrWhiteSpace($env:GH_TOKEN)) {
        throw 'The download step requires the ephemeral GitHub Actions token.'
    }
    if (Test-Path -LiteralPath $proofRoot) {
        throw 'Unexpected prior verification data in the runner temporary directory.'
    }

    $baseline = Get-ReleaseMetadata $baselineTag
    $candidate = Get-ReleaseMetadata $candidateTag
    if ($baseline.tagName -cne $baselineTag -or $baseline.isDraft -ne $false -or
        $baseline.isPrerelease -ne $false) {
        throw 'The baseline is not the expected public stable release.'
    }
    if ($candidate.tagName -cne $candidateTag -or $candidate.isDraft -ne $true -or
        $candidate.isPrerelease -ne $false -or $candidate.targetCommitish -cne $sourceCommit) {
        throw 'The candidate must be an unpublished full release targeting the exact verified source SHA.'
    }

    $null = New-Item -ItemType Directory -Path $proofRoot
    $null = New-Item -ItemType Directory -Path $baselineDir, $candidateDir
    & gh release download $baselineTag --repo $repository --dir $baselineDir --pattern $setupFile
    if ($LASTEXITCODE -ne 0) { throw 'Baseline installer download failed.' }
    & gh release download $candidateTag --repo $repository --dir $candidateDir --pattern $setupFile --pattern $portableFile --pattern SHA256SUMS.txt
    if ($LASTEXITCODE -ne 0) { throw 'Draft asset download failed.' }

    Assert-Sha256 $baselineSetup $baselineHash
    Assert-Sha256 $candidateSetup $candidateHash
    Assert-Sha256 $candidatePortable $portableHash
    $publishedManifest = @(Get-Content -LiteralPath (Join-Path $candidateDir 'SHA256SUMS.txt'))
    $expectedManifest = @("$candidateHash  $setupFile", "$portableHash  $portableFile")
    if ($publishedManifest.Count -ne 2 -or
        (Compare-Object -ReferenceObject $expectedManifest -DifferenceObject $publishedManifest)) {
        throw 'Draft checksum manifest does not describe the exact canonical release assets.'
    }
    Write-Output 'Exact baseline and draft assets verified. The release remains a draft.'
    return
}

if ((Test-Path Env:GH_TOKEN) -or (Test-Path Env:GITHUB_TOKEN)) {
    throw 'No GitHub token may be inherited by the installer step.'
}
Assert-Sha256 $baselineSetup $baselineHash
Assert-Sha256 $candidateSetup $candidateHash
Assert-Sha256 $candidatePortable $portableHash

$local = [Environment]::GetFolderPath('LocalApplicationData')
if ([string]::IsNullOrWhiteSpace($local) -or $local -ine $env:LOCALAPPDATA) {
    throw 'The runner does not have the expected Windows application data directory.'
}
$app = Join-Path $local 'Programs\PandasLcars'
$data = Join-Path $local 'PandaLcarsTactical'
$suiteId = '{14879574-8B63-46B1-9669-6E8293A87C88}_is1'
$uninstallKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$suiteId"
$autorunKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
if ((Test-Path -LiteralPath $app) -or (Test-Path -LiteralPath $data) -or
    (Test-Path -LiteralPath (Join-Path $local 'PandaLcarsIntelligenceProduction')) -or
    (Test-Path -LiteralPath (Join-Path $local 'PandaLcarsNotifyProduction')) -or
    (Test-Path -LiteralPath $uninstallKey) -or
    (Get-ItemProperty -LiteralPath $autorunKey -Name PandasLcars -ErrorAction SilentlyContinue) -or
    (Get-Process -Name PandasLcars -ErrorAction SilentlyContinue)) {
    throw 'This is not a fresh LCARS profile. No installer was started.'
}

function Invoke-LcarsSetup([string] $Setup, [string] $Label) {
    $log = Join-Path $proofRoot "$Label.log"
    $arguments = @(
        '/VERYSILENT',
        '/SUPPRESSMSGBOXES',
        '/NORESTART',
        '/SP-',
        '/NOCLOSEAPPLICATIONS',
        '/NORESTARTAPPLICATIONS',
        '/TASKS=""',
        ('/LOG="' + $log + '"')
    )
    $process = Start-Process -FilePath $Setup -ArgumentList $arguments -WindowStyle Hidden -Wait -PassThru
    if ($process.ExitCode -ne 0) {
        throw "$Label installer exited with code $($process.ExitCode)."
    }
}

function Assert-InstalledVersion([string] $FileVersion, [string] $ProductVersion) {
    $exe = Get-Item -LiteralPath (Join-Path $app 'PandasLcars.exe')
    if ($exe.VersionInfo.FileVersion -cne $FileVersion -or
        $exe.VersionInfo.ProductVersion -cne $ProductVersion) {
        throw "Unexpected installed version: $($exe.VersionInfo.ProductVersion) ($($exe.VersionInfo.FileVersion))."
    }
}

Invoke-LcarsSetup $baselineSetup 'baseline-0.6.22'
Assert-InstalledVersion '0.6.22.0' '0.6.22+ee4df00a25617d86ef900d86a94c3c4162519535'

$null = New-Item -ItemType Directory -Path $data -Force
$settings = [ordered]@{
    'display.json' = '{"device":"QA-DISPLAY","monitor":3}'
    'quicklaunch.json' = '[{"name":"QA","url":"https://example.invalid/"}]'
    'services.json' = '{"services":["qa-weather"]}'
    'qa-preservation.txt' = 'Synthetic settings preservation fixture'
}
$hashes = @{}
foreach ($name in $settings.Keys) {
    $path = Join-Path $data $name
    if (Test-Path -LiteralPath $path) { throw "Synthetic setting unexpectedly exists: $name." }
    Set-Content -LiteralPath $path -Value $settings[$name] -Encoding utf8
    $hashes[$name] = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash
}

Invoke-LcarsSetup $candidateSetup 'upgrade-0.6.24'
Assert-InstalledVersion '0.6.24.0' '0.6.24'
foreach ($name in $settings.Keys) {
    Assert-Sha256 (Join-Path $data $name) $hashes[$name]
}

$zip = [IO.Compression.ZipFile]::OpenRead($candidatePortable)
try {
    $entry = $zip.GetEntry('PandasLcars.exe')
    if ($null -eq $entry) { throw 'Portable package does not contain its root executable.' }
    $stream = $entry.Open()
    try { $expectedExe = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
    finally { $stream.Dispose() }
} finally {
    $zip.Dispose()
}
Assert-Sha256 (Join-Path $app 'PandasLcars.exe') $expectedExe

$summary = @(
    '### Exact Windows installer upgrade passed',
    '',
    "- Stable baseline: $baselineTag ($baselineHash)",
    "- Draft candidate: $candidateTag ($candidateHash)",
    "- Candidate source: $sourceCommit",
    '- Installed product version: 0.6.24',
    "- Preserved synthetic settings: $($settings.Count)",
    '- Installed application executable matches the portable package.',
    '- No application launch or private service access was required for this installer proof.'
)
$summary | Add-Content -LiteralPath $env:GITHUB_STEP_SUMMARY -Encoding utf8
$summary | ForEach-Object { Write-Output $_ }
