param(
    [string]$Tag
)

$ErrorActionPreference = 'Stop'
$project = Join-Path $PSScriptRoot '../PandaLcarsTactical/PandaLcarsTactical.csproj'
$configuration = @('-p:Configuration=Release', '-p:Platform=x64', '-p:LcarsNotionProduction=true')
$result = & dotnet msbuild $project '-getProperty:Version,AssemblyVersion,FileVersion' @configuration
if ($LASTEXITCODE -ne 0) { throw 'MSBuild version evaluation failed.' }

$properties = ($result -join "`n" | ConvertFrom-Json).Properties
$version = [string]$properties.Version
if ($version -notmatch '^\d+\.\d+\.\d+$' -or
    $properties.AssemblyVersion -ne "$version.0" -or $properties.FileVersion -ne "$version.0") {
    throw 'MSBuild release, assembly and file versions are inconsistent.'
}
if ($Tag -and $Tag -cne "v$version") {
    throw "Tag '$Tag' must match the evaluated app version v$version."
}

$version
