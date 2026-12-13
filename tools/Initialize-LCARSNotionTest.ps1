# Copy this block into an interactive PowerShell in the LCARS-Test account.
# Never run on the normal user profile; no credentials are printed or put in clipboard.
& {
    $ErrorActionPreference = 'Stop'
    if ($env:USERNAME -ine 'LCARS-Test' -or [IO.Path]::GetFileName($env:USERPROFILE) -ine 'LCARS-Test') {
        throw 'Only run this setup in the isolated LCARS-Test Windows account.'
    }
    Add-Type -AssemblyName System.Security
    $local = [Environment]::GetFolderPath([Environment+SpecialFolder]::LocalApplicationData)
    $folder = Join-Path $local 'PandaLcarsIntelligenceStaging'
    $file = Join-Path $folder 'project-read.dpapi'
    $data = $null
    try {
        if (Test-Path -LiteralPath $file -PathType Leaf) {
            if ((Get-Item -LiteralPath $file).Length -gt 8192) { throw 'Invalid test credential; stop.' }
            $data = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($file), $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
        } else {
            $random = New-Object byte[] 32
            $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
            try { $rng.GetBytes($random); $data = [Text.Encoding]::UTF8.GetBytes([Convert]::ToBase64String($random).TrimEnd('=').Replace('+','-').Replace('/','_')) }
            finally { $rng.Dispose(); [Array]::Clear($random,0,$random.Length) }
            New-Item -ItemType Directory -Path $folder -Force | Out-Null
            $protected = [Security.Cryptography.ProtectedData]::Protect($data, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
            $out = [IO.File]::Open($file,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
            try { $out.Write($protected,0,$protected.Length) } finally { $out.Dispose(); [Array]::Clear($protected,0,$protected.Length) }
        }
        if ($data.Length -ne 43 -or [Text.Encoding]::UTF8.GetString($data) -cnotmatch '^[A-Za-z0-9_-]{43}$') { throw 'Invalid test credential format.' }
        $sha = [Security.Cryptography.SHA256]::Create()
        try { $digest = ([BitConverter]::ToString($sha.ComputeHash($data))).Replace('-','').ToLowerInvariant() } finally { $sha.Dispose() }
        [Environment]::SetEnvironmentVariable('PANDAS_LCARS_ISOLATED_NOTION_TEST','1','User')
        $env:PANDAS_LCARS_ISOLATED_NOTION_TEST = '1'
        Write-Host 'Only the one-way SHA256 digest, never the key:'
        Write-Host "LCARS_CLIENT_SHA256=$digest"
        Write-Host 'Send this digest to the assistant. Do not send the credential file.'
        $app = Join-Path $local 'Programs\PandasLcars\PandasLcars.exe'
        if (Test-Path -LiteralPath $app -PathType Leaf) { Write-Host 'After installing the new test package, and after closing LCARS, launch it from this PowerShell:'; Write-Host 'Start-Process "$env:LOCALAPPDATA\Programs\PandasLcars\PandasLcars.exe"' }
    } finally { if($null -ne $data){[Array]::Clear($data,0,$data.Length)} }
}
