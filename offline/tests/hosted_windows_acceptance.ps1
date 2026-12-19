# Accepted only on an ephemeral GitHub-hosted Windows runner.
# Prepare test dependencies and run a clean, non-admin subprocess, never on an owner's machine.
param(
    [Parameter(Mandatory)][string] $Python,
    [Parameter(Mandatory)][string] $Makensis
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_OS -ne 'Windows' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'This acceptance helper is restricted to the disposable GitHub-hosted Windows runner.'
}
$token = [Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $token.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'The hosted account must provision a separate limited account. Testing as an administrator is not a fallback.'
}

$name = 'VaultQA' + [guid]::NewGuid().ToString('N').Substring(0, 10)
$password = ConvertTo-SecureString -AsPlainText -Force ("Va9!" + [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(24)))
$user = New-LocalUser -Name $name -Password $password -Description 'Disposable Instagram Vault acceptance account'
try {
    $usersGroup = Get-LocalGroup -SID ([Security.Principal.SecurityIdentifier] 'S-1-5-32-545')
    if (-not (Get-LocalGroupMember -Group $usersGroup | Where-Object { $_.SID.Value -eq $user.SID.Value })) {
        Add-LocalGroupMember -Group $usersGroup -Member $user
    }
    $stage = Join-Path ([Environment]::GetFolderPath('CommonDocuments')) $name
    if (Test-Path -LiteralPath $stage) { throw 'The chosen test folder is not new.' }
    New-Item -ItemType Directory -Path $stage | Out-Null
    $acl = Get-Acl -LiteralPath $stage
    $rule = [Security.AccessControl.FileSystemAccessRule]::new(
        $user.SID, 'Modify', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
    $acl.AddAccessRule($rule)
    Set-Acl -LiteralPath $stage -AclObject $acl

    $source = Join-Path $PSScriptRoot '..'
    $dist = Join-Path $stage 'package'
    & $Python (Join-Path $source 'packaging\build.py') --out $dist --makensis $Makensis
    if ($LASTEXITCODE -ne 0) { throw 'Windows packaging failed.' }

    $edge = @(
        (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'),
        (Join-Path ([Environment]::GetEnvironmentVariable('ProgramFiles(x86)')) 'Microsoft\Edge\Application\msedge.exe')
    ) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if (-not $edge) { throw 'Microsoft Edge was not found on the hosted image.' }
    $deps = Join-Path $stage 'deps'
    & $Python -m pip install --disable-pip-version-check --only-binary=:all: --target $deps 'playwright==1.62.0'
    if ($LASTEXITCODE -ne 0) { throw 'Installing the official Playwright test dependency failed.' }
    # On Windows pip can move unpacked wheels into --target on the same volume.
    # Moved directories can retain the caller's Temp ACL instead of inheriting the staging ACL.
    # Give only the disposable SID read/execute on this test dependency tree.
    $ace = '*' + $user.SID.Value + ':(OI)(CI)RX'
    & (Join-Path $env:SystemRoot 'System32\icacls.exe') $deps /grant $ace /T /Q
    if ($LASTEXITCODE -ne 0) { throw 'Could not grant fixture runtime access to the disposable account.' }
    if (-not (Test-Path -LiteralPath (Join-Path $deps 'playwright\sync_api\__init__.py') -PathType Leaf)) {
        throw 'The official browser test package does not have the expected module layout.'
    }
    $tests = Join-Path $stage 'offline\tests'
    $fixtures = Join-Path $stage 'offline\fixtures'
    New-Item -ItemType Directory -Path $tests, $fixtures | Out-Null
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'browser_smoke.py') -Destination $tests
    Copy-Item -LiteralPath (Join-Path $source 'fixtures\make_sample.py') -Destination $fixtures
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'windows_standard_user.ps1') -Destination $stage
    @{
        Python = (Get-Item -LiteralPath $Python).FullName
        Edge = $edge
        Sid = $user.SID.Value
        RunnerAccount = $env:USERNAME
    } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $stage 'case.json') -Encoding utf8

    $edition = Get-CimInstance Win32_OperatingSystem | Select-Object -First 1
    Write-Host "Native VM: $($edition.Caption) $($edition.Version) build $($edition.BuildNumber) $($edition.OSArchitecture)"
    Write-Host "Test browser binary: Edge $((Get-Item -LiteralPath $edge).VersionInfo.ProductVersion)"
    $child = Join-Path $stage 'windows_standard_user.ps1'
    $hostExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $creds = [PSCredential]::new("$env:COMPUTERNAME\$name", $password)
    $launch = @{
        FilePath = $hostExe
        Credential = $creds
        LoadUserProfile = $true
        WorkingDirectory = $stage
        ArgumentList = ('-NoProfile -NonInteractive -File "' + $child + '"')
        PassThru = $true
        Wait = $true
    }
    $p = Start-Process @launch
    foreach ($file in @('result.txt','browser.stdout.log','browser.stderr.log')) {
        $path = Join-Path $stage $file
        if (Test-Path -LiteralPath $path) { Get-Content -LiteralPath $path }
    }
    if ($p.ExitCode -ne 0 -or -not (Test-Path -LiteralPath (Join-Path $stage 'passed.txt'))) {
        throw "Limited Windows user acceptance did not pass (exit $($p.ExitCode)); confirm the child result above."
    }
    Write-Host 'PASS: native standard-user Windows Setup, actual installed UI, and removal/retention checks.'
} finally {
    Remove-LocalUser -SID $user.SID -ErrorAction Continue
}
