param(
  [Parameter(Mandatory=$true)][string]$DotnetPath,
  [Parameter(Mandatory=$true)][string]$InnoSetupPath
)
$ErrorActionPreference='Stop'
# This script only builds/packages in this private checkout. It never installs, starts,
# tags, pushes or deploys anything. Running the installer requires a separate test account.
$root=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
Push-Location $root
try {
  if(!(Test-Path -LiteralPath $DotnetPath -PathType Leaf) -or !(Test-Path -LiteralPath $InnoSetupPath -PathType Leaf)){throw 'SDK or Inno Setup executable missing'}
  $head=(git rev-parse HEAD).Trim()
  if($LASTEXITCODE){throw 'No candidate commit'}
  git merge-base --is-ancestor 243dadd689b2e3ccf5db5f2786ff590b5be82037 $head
  if($LASTEXITCODE){throw 'Candidate ancestry mismatch'}
  $dirty=git status --porcelain
  if($dirty){throw 'Commit all intended candidate changes locally before packaging; no push'}
  $version=([xml](Get-Content -LiteralPath 'PandaLcarsTactical/PandaLcarsTactical.csproj' -Raw)).SelectSingleNode('/Project/PropertyGroup/Version').InnerText
  if($version -ne '0.6.21'){throw 'Unexpected version'}
  if(Test-Path -LiteralPath 'artifacts'){throw 'Existing artifacts; use a fresh test checkout, never overwrite'}
  & $DotnetPath --list-sdks
  if($LASTEXITCODE){throw 'SDK unavailable'}
  & $DotnetPath run --project PandaLcarsTactical.Intelligence.Tests/PandaLcarsTactical.Intelligence.Tests.csproj -c Release
  if($LASTEXITCODE){throw 'Native project contract tests failed'}
  & $DotnetPath run --project PandaLcarsTactical.Tests/PandaLcarsTactical.Tests.csproj -c Release
  if($LASTEXITCODE){throw 'Core native tests failed'}
  & $DotnetPath run --project PandaLcarsTactical.SpaceX.Tests/PandaLcarsTactical.SpaceX.Tests.csproj -c Release
  if($LASTEXITCODE){throw 'SpaceX native tests failed'}
  & $DotnetPath run --project PandaLcarsTactical.Lightning.Tests/PandaLcarsTactical.Lightning.Tests.csproj -c Release
  if($LASTEXITCODE){throw 'Lightning native tests failed'}
  & $DotnetPath run --project PandaLcarsTactical.Intelligence.Tests/PandaLcarsTactical.Intelligence.Tests.csproj -c Release -p:LcarsNotionProduction=true
  if($LASTEXITCODE){throw 'Inert production contract tests failed'}
  & $DotnetPath publish PandaLcarsTactical/PandaLcarsTactical.csproj -c Release -p:Platform=x64 -p:LcarsPrivateAcceptanceBuild=true -p:LcarsNotionProduction=false -o artifacts/app
  if($LASTEXITCODE){throw 'Windows publish failed'}
  $app=Get-Item -LiteralPath artifacts/app/PandasLcars.exe
  if($app.VersionInfo.FileVersion -ne '0.6.21.0'){throw 'Unexpected executable version'}
  Copy-Item -LiteralPath README.md,PandaLcarsTactical/CHANGELOG.md -Destination artifacts/app
  & $InnoSetupPath "/DAppVersion=$version" "/DPrivateAcceptanceBuild=1" installer/PandasLcars.iss
  if($LASTEXITCODE){throw 'Installer compilation failed'}
  Compress-Archive -Path 'artifacts/app/*' -DestinationPath 'artifacts/PandasLcars-Windows-x64.zip'
  $hashes=Get-FileHash -LiteralPath 'artifacts/PandasLcars-Setup.exe','artifacts/PandasLcars-Windows-x64.zip' -Algorithm SHA256
  $hashes|ForEach-Object { "$($_.Hash.ToLower())  $(Split-Path $_.Path -Leaf)" }|Set-Content -LiteralPath artifacts/SHA256SUMS.txt
  $report=@("Version $version","Commit $head","Private acceptance build: LCARS-Test only","No installed Windows or authorized live Notion test asserted by this packaging script")
  $report+= $hashes|ForEach-Object {"$($_.Hash.ToLower())  $(Split-Path $_.Path -Leaf)"}
  $report+= @("Installer Authenticode: $((Get-AuthenticodeSignature -LiteralPath artifacts/PandasLcars-Setup.exe).Status)","App Authenticode: $((Get-AuthenticodeSignature -LiteralPath artifacts/app/PandasLcars.exe).Status)")
  $report|Set-Content -LiteralPath artifacts/InstallerIntegrityReport.txt
  Write-Output 'Private build artifacts prepared; installed acceptance NOT implied.'
} finally { Pop-Location }
