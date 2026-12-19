Unicode true
Name "Instagram Vault Offline (Beta)"
; Use the compiler directory so native Windows and POSIX use the same file references.
!cd "${APP_DIR}"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Programs\Instagram Vault Offline Beta"
RequestExecutionLevel user
SetCompressor zlib
BrandingText "Instagram Vault Offline · 1.0.0-beta.1"
VIProductVersion "1.0.0.1"
VIAddVersionKey "ProductName" "Instagram Vault Offline"
VIAddVersionKey "FileDescription" "Per-user offline library beta setup"
VIAddVersionKey "FileVersion" "1.0.0-beta.1"
VIAddVersionKey "LegalCopyright" "Instagram Vault contributors"
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
Section "Offline library"
  SetShellVarContext current
  StrCmp $LOCALAPPDATA "" missing_profile
  StrCmp $SMPROGRAMS "" missing_profile profile_ready
  missing_profile:
  MessageBox MB_ICONSTOP|MB_OK "Windows could not resolve the current user's installation folders." /SD IDOK
  SetErrorLevel 3
  Abort
  profile_ready:
  ; Never overlay an unrecognized app directory, even when /D was supplied.
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Instagram Vault Offline Beta"
  IfFileExists "$INSTDIR\*.*" 0 install
  IfFileExists "$INSTDIR\vault-beta.install" install 0
  MessageBox MB_ICONSTOP|MB_OK "That folder already exists and is not an Instagram Vault installation." /SD IDOK
  SetErrorLevel 2
  Abort
  install:
  SetOutPath "$INSTDIR"
  File "index.html"
  File "core.js"
  File "import.js"
  File "ui.js"
  File "style.css"
  File "START-HERE.md"
  File "LICENSE"
  File "THIRD-PARTY.txt"
  File "sample-export.zip"
  FileOpen $0 "$INSTDIR\vault-beta.install" w
  FileWrite $0 "Instagram Vault Offline beta"
  FileClose $0
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Instagram Vault Offline Beta.lnk" "$INSTDIR\index.html"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\InstagramVaultOfflineBeta" "DisplayName" "Instagram Vault Offline (Beta)"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\InstagramVaultOfflineBeta" "DisplayVersion" "1.0.0-beta.1"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\InstagramVaultOfflineBeta" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  SetShellVarContext current
  IfFileExists "$INSTDIR\vault-beta.install" recognized 0
  Abort
  recognized:
  Delete "$SMPROGRAMS\Instagram Vault Offline Beta.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\InstagramVaultOfflineBeta"
  Delete "$INSTDIR\index.html"
  Delete "$INSTDIR\core.js"
  Delete "$INSTDIR\import.js"
  Delete "$INSTDIR\ui.js"
  Delete "$INSTDIR\style.css"
  Delete "$INSTDIR\START-HERE.md"
  Delete "$INSTDIR\LICENSE"
  Delete "$INSTDIR\THIRD-PARTY.txt"
  Delete "$INSTDIR\sample-export.zip"
  Delete "$INSTDIR\vault-beta.install"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
