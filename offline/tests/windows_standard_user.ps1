# Child of hosted_windows_acceptance.ps1; executed using the disposable limited account.
param([switch] $ProfilePrepared)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$stage = $PSScriptRoot
$report = Join-Path $stage 'result.txt'
function Note([string] $value) { Add-Content -LiteralPath $report -Value $value -Encoding utf8 }
function Check([bool] $condition, [string] $errorMessage) { if (-not $condition) { throw $errorMessage } }
function FileDigest([string] $path) {
    $stream = [IO.File]::OpenRead($path)
    $hash = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($hash.ComputeHash($stream)).Replace('-', '').ToLowerInvariant() }
    finally { $stream.Dispose(); $hash.Dispose() }
}


try {
    $config = Get-Content -LiteralPath (Join-Path $stage 'case.json') -Raw | ConvertFrom-Json
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = [Security.Principal.WindowsPrincipal]::new($identity)
    Check ($identity.User.Value -eq $config.Sid) 'Unexpected Windows identity.'
    Check (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) 'Test cannot run as an administrator.'
    # A first noninteractive logon can leave shell folders missing and inherit a launcher
    # environment. Derive the home only from the verified SID's loaded profile, then create
    # the ordinary user directories there before asking the shell to resolve them.
    $profileKey = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\ProfileList\' + $identity.User.Value
    $userProfileValue = (Get-ItemProperty -LiteralPath $profileKey -Name ProfileImagePath).ProfileImagePath
    $homeDir = [IO.Path]::GetFullPath([Environment]::ExpandEnvironmentVariables($userProfileValue))
    Check (Test-Path -LiteralPath $homeDir -PathType Container) 'The limited account profile directory was not loaded.'
    Check ((Split-Path $homeDir -Leaf) -ne $config.RunnerAccount) 'Test is using the runner administrator profile.'
    Check (Test-Path -LiteralPath ('Registry::HKEY_USERS\' + $identity.User.Value)) 'The limited account registry hive was not loaded.'
    $expectedLocal = Join-Path $homeDir 'AppData\Local'
    $expectedRoaming = Join-Path $homeDir 'AppData\Roaming'
    if ($ProfilePrepared) {
        Check ($env:USERPROFILE -ieq $homeDir -and $env:LOCALAPPDATA -ieq $expectedLocal -and $env:APPDATA -ieq $expectedRoaming) 'The restarted limited process did not inherit its own profile environment.'
        $local = $expectedLocal
        $programs = Join-Path $expectedRoaming 'Microsoft\Windows\Start Menu\Programs'
    } else {
        $env:USERPROFILE = $homeDir
        $env:HOME = $homeDir
        $env:LOCALAPPDATA = Join-Path $homeDir 'AppData\Local'
        $env:APPDATA = Join-Path $homeDir 'AppData\Roaming'
        $local = $env:LOCALAPPDATA
        $programs = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
        New-Item -ItemType Directory -Path $local, $programs -Force | Out-Null
        # Hosted RunAs creates the SID profile/hive before Explorer has populated its Windows
        # directory mappings. Seed just the normal folder values in this disposable SID's hive.
        # Do not change elevation, signing, AppLocker, or browser sandbox settings.
        $explorer = 'Registry::HKEY_USERS\' + $identity.User.Value + '\Software\Microsoft\Windows\CurrentVersion\Explorer'
        $userFolders = Join-Path $explorer 'User Shell Folders'
        $legacyFolders = Join-Path $explorer 'Shell Folders'
        $relativeFolders = @{
            'AppData' = '%USERPROFILE%\AppData\Roaming'
            'Local AppData' = '%USERPROFILE%\AppData\Local'
            'Programs' = '%USERPROFILE%\AppData\Roaming\Microsoft\Windows\Start Menu\Programs'
        }
        $legacyValues = @{ 'AppData' = $env:APPDATA; 'Local AppData' = $local; 'Programs' = $programs }
        foreach ($regPath in @($userFolders, $legacyFolders)) {
            if (-not (Test-Path -LiteralPath $regPath)) { New-Item -Path $regPath -Force | Out-Null }
            foreach ($key in $relativeFolders.Keys) {
                if ($regPath -eq $userFolders) {
                    New-ItemProperty -LiteralPath $regPath -Name $key -Value $relativeFolders[$key] -PropertyType ExpandString -Force | Out-Null
                } else {
                    New-ItemProperty -LiteralPath $regPath -Name $key -Value $legacyValues[$key] -PropertyType String -Force | Out-Null
                }
            }
        }
        Note 'Prepared the disposable account''s default Windows shell folders within its own SID hive.'
        # The first RunAs host can cache the launching profile's shell directories before this
        # script starts. A fresh process inherits the corrected environment, not those caches.
        $childArgs = '-NoProfile -NonInteractive -File "' + $PSCommandPath + '" -ProfilePrepared'
        $second = Start-Process -FilePath (Join-Path $PSHOME 'powershell.exe') -WorkingDirectory $stage -ArgumentList $childArgs -PassThru -Wait
        exit $second.ExitCode
    }
    $shellLocal = [Environment]::GetFolderPath('LocalApplicationData', 'DoNotVerify')
    $shellPrograms = [Environment]::GetFolderPath('Programs', 'DoNotVerify')
    $prefix = $homeDir.TrimEnd('\') + '\'
    Note "Profile $homeDir; shell LocalAppData $shellLocal; shell Programs $shellPrograms"
    foreach ($folder in @($shellLocal,$shellPrograms)) {
        if ($folder) {
            Check ($folder.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) 'A shell folder was resolved outside the verified account profile.'
        }
    }
    Note 'Identity: separate loaded user profile and non-administrator token verified.'

    $env:TEMP = Join-Path $local 'Temp'
    $env:TMP = $env:TEMP
    New-Item -ItemType Directory -Path $env:TEMP -Force | Out-Null
    $env:PYTHONUTF8 = '1'
    $env:PYTHONNOUSERSITE = '1'
    $env:VAULT_PYTHON_TEST_DEPS = Join-Path $stage 'deps'
    $env:PYTHONPATH = $env:VAULT_PYTHON_TEST_DEPS
    $env:VAULT_CHROME = $config.Edge

    $dir = Join-Path $local 'Programs\Instagram Vault Offline Beta'
    $setup = @(Get-ChildItem -LiteralPath (Join-Path $stage 'package') -Filter '*-Setup.exe')
    $zip = @(Get-ChildItem -LiteralPath (Join-Path $stage 'package') -Filter '*-Portable.zip')
    Check ($setup.Count -eq 1 -and $zip.Count -eq 1) 'Expected exactly one candidate installer and one portable ZIP.'
    $reg = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\InstagramVaultOfflineBeta'
    $shortcut = Join-Path $programs 'Instagram Vault Offline Beta.lnk'
    foreach ($path in @($dir, $reg, $shortcut)) {
        Check (-not (Test-Path -LiteralPath $path)) 'The standard-user install is not clean.'
    }
    Note "Setup SHA-256: $(FileDigest $setup[0].FullName)"
    $p = Start-Process -FilePath $setup[0].FullName -ArgumentList '/S' -PassThru -Wait
    Check ($p.ExitCode -eq 0) "Setup failed with exit code $($p.ExitCode)."
    $uninstaller = Join-Path $dir 'Uninstall.exe'
    foreach ($path in @($dir, $reg, $shortcut, $uninstaller)) {
        Check (Test-Path -LiteralPath $path) "Missing expected user-scope install entry: $path"
    }
    foreach ($root in @('HKLM:\Software\Microsoft\Windows','HKLM:\Software\WOW6432Node\Microsoft\Windows')) {
        $machineReg = Join-Path $root 'CurrentVersion\Uninstall\InstagramVaultOfflineBeta'
        Check (-not (Test-Path -LiteralPath $machineReg)) 'Installer created a machine-wide registry entry.'
    }
    $shell = New-Object -ComObject WScript.Shell
    $entry = $shell.CreateShortcut($shortcut).TargetPath
    Check ($entry -ieq (Join-Path $dir 'index.html')) 'Start Menu shortcut has the wrong target.'
    $regEntry = Get-ItemProperty -LiteralPath $reg
    Check ($regEntry.DisplayVersion -eq '1.0.0-beta.1') 'Wrong per-user installer version.'
    Check ($regEntry.UninstallString -eq ('"' + $uninstaller + '"')) 'Bad per-user uninstall command.'
    Note 'Installer: clean per-user install, versioned HKCU record, no HKLM record, and Start Menu shortcut target verified.'

    $files = @('index.html','core.js','import.js','ui.js','style.css','START-HERE.md','LICENSE','THIRD-PARTY.txt','sample-export.zip')
    $allow = $files + @('vault-beta.install','Uninstall.exe')
    Check (@(Get-ChildItem -LiteralPath $dir -Force).Count -eq $allow.Count) 'Unexpected installed payload entries.'
    foreach ($f in $allow) { Check (Test-Path -LiteralPath (Join-Path $dir $f) -PathType Leaf) "Missing installed file: $f" }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [IO.Compression.ZipFile]::OpenRead($zip[0].FullName)
    try {
        Check ($archive.Entries.Count -eq $files.Count) 'Unexpected portable payload.'
        foreach ($f in $files) {
            $e = $archive.GetEntry($f)
            Check ($null -ne $e) "Missing $f in portable ZIP."
            $stream = $e.Open()
            $memory = [IO.MemoryStream]::new()
            try {
                $stream.CopyTo($memory)
                $expected = [Convert]::ToBase64String($memory.ToArray())
                $installed = [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $dir $f)))
                Check ($expected -ceq $installed) "Install/ZIP file mismatch: $f"
            } finally { $memory.Dispose(); $stream.Dispose() }
        }
    } finally { $archive.Dispose() }
    Note 'Payload: actual installed application matches all nine portable files byte for byte.'

    # Test precisely the file resolved from the shortcut, without relying on a GUI or first-run defaults.
    $env:VAULT_INSTALLED_ENTRY = $entry
    $backup = Join-Path $homeDir 'Documents\Vault synthetic backup.json'
    $env:VAULT_BACKUP_EVIDENCE = $backup
    $open = @{
        FilePath = $config.Python
        ArgumentList = ('-u "' + (Join-Path $stage 'offline\tests\browser_smoke.py') + '"')
        PassThru = $true
        Wait = $true
        RedirectStandardOutput = (Join-Path $stage 'browser.stdout.log')
        RedirectStandardError = (Join-Path $stage 'browser.stderr.log')
    }
    $b = Start-Process @open
    Check ($b.ExitCode -eq 0) "Installed browser suite returned $($b.ExitCode)."
    Check (Test-Path -LiteralPath $backup) 'Browser test did not retain the out-of-install-folder JSON backup.'
    $before = (FileDigest $backup)
    $unrelated = Join-Path $dir 'unrelated-synthetic-sentinel.txt'
    Set-Content -LiteralPath $unrelated -Value 'Unrelated synthetic file; remove only known app files.' -Encoding utf8
    $unrelatedBefore = (FileDigest $unrelated)
    Note 'Browser: passed the installed-entry Edge offline suite using only fictional archives.'

    $u = Start-Process -FilePath $uninstaller -ArgumentList '/S' -PassThru -Wait
    Check ($u.ExitCode -eq 0) "Uninstaller failed with exit code $($u.ExitCode)."
    $removedPaths = @($reg,$shortcut) + ($allow | ForEach-Object { Join-Path $dir $_ })
    $deadline = (Get-Date).AddSeconds(30)
    do {
        $stillPresent = @($removedPaths | Where-Object { Test-Path -LiteralPath $_ })
        if ($stillPresent.Count) { Start-Sleep -Milliseconds 250 }
    } while ($stillPresent.Count -and (Get-Date) -lt $deadline)
    Check ($stillPresent.Count -eq 0) ("Uninstall did not remove app entries: " + ($stillPresent -join ', '))
    Check ((FileDigest $backup) -eq $before) 'External JSON backup changed or disappeared.'
    Check ((FileDigest $unrelated) -eq $unrelatedBefore) 'Uninstall modified an unrelated co-located file.'
    Note 'Uninstaller: removed all app payload files, marker, executable, shortcut, and per-user registry entry; preserved unrelated co-located file and external backup.'
    Set-Content -LiteralPath (Join-Path $stage 'passed.txt') -Value 'verified'
    exit 0
} catch {
    Note ("FAIL: " + $_.Exception.Message)
    Note $_.ScriptStackTrace
    exit 1
}
