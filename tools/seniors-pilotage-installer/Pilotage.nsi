Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!include "WordFunc.nsh"
!include "x64.nsh"
!include "WinVer.nsh"

Name "VHR Seniors - Centre de pilotage"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Programs\VHR Seniors Centre de pilotage"
InstallDirRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\VHR-Seniors-Centre-Pilotage" "InstallLocation"
RequestExecutionLevel user
SetCompressor lzma
SetCompressorDictSize 16
ShowInstDetails show
ShowUninstDetails show
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1036 "ProductName" "VHR Seniors - Centre de pilotage"
VIAddVersionKey /LANG=1036 "CompanyName" "VHR Dashboard"
VIAddVersionKey /LANG=1036 "FileDescription" "Installation autonome du centre de pilotage VHR Seniors"
VIAddVersionKey /LANG=1036 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1036 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1036 "LegalCopyright" "VHR Dashboard"

!define APP_ID "VHR-Seniors-Centre-Pilotage"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}"
!define EDGE_KEY "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
!define MUI_ICON "${PAYLOAD}\VHR-Seniors-logo.ico"
!define MUI_UNICON "${PAYLOAD}\VHR-Seniors-logo.ico"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_BITMAP "${HEADER_BITMAP}"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TEXT "Installe uniquement le centre de pilotage Windows VHR Seniors, son serveur local et ses composants.$\r$\n$\r$\nAucun jeu Windows ou PC-VR n'est installe. Les donnees existantes sont conservees.$\r$\n$\r$\nFermez vos seances avant une mise a jour."
!insertmacro MUI_PAGE_WELCOME
!define MUI_LICENSEPAGE_TEXT_TOP "Informations sur l'installation et les composants inclus."
!define MUI_LICENSEPAGE_TEXT_BOTTOM "Lisez ces informations avant de continuer."
!define MUI_LICENSEPAGE_BUTTON "Suivant >"
!insertmacro MUI_PAGE_LICENSE "${INFORMATION}"
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE CheckDirectory
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TEXT "Le centre de pilotage est installe.$\r$\n$\r$\nUtilisez le raccourci du bureau ou du menu Demarrer.$\r$\n$\r$\nLes reglages, associations et sauvegardes existants sont conserves."
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH
!insertmacro MUI_LANGUAGE "French"

Var RemoveFailed
Var MaintenanceTool
Var MutexHandle

!macro Initialise
  SetShellVarContext current
  SetRegView 64
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Windows 64 bits est necessaire." /SD IDOK
    SetErrorLevel 1
    Quit
  ${EndIf}
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "Windows 10 ou Windows 11 est necessaire." /SD IDOK
    SetErrorLevel 1
    Quit
  ${EndIf}
  System::Call 'kernel32::CreateMutexW(p 0, i 0, w "Local\VHR-Seniors-Centre-Pilotage-Setup") p.r0 ?e'
  Pop $1
  StrCpy $MutexHandle $0
  ${If} $0 = 0
    MessageBox MB_ICONSTOP "Impossible de reserver cette installation (code $1)." /SD IDOK
    SetErrorLevel 1
    Quit
  ${EndIf}
  ${If} $1 = 183
    MessageBox MB_ICONSTOP "Une installation ou desinstallation est deja en cours." /SD IDOK
    SetErrorLevel 1
    Quit
  ${EndIf}
!macroend

Function .onInit
  !insertmacro Initialise
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  File /oname=Maintenance-Pilotage.exe "${PAYLOAD}\Maintenance-Pilotage.exe"
  StrCpy $MaintenanceTool "$PLUGINSDIR\Maintenance-Pilotage.exe"
FunctionEnd

Function un.onInit
  !insertmacro Initialise
  ClearErrors
  FileOpen $0 "$INSTDIR\centre-pilotage.install" r
  FileRead $0 $1
  FileClose $0
  ${If} ${Errors}
  ${OrIf} $1 != "${APP_ID}"
    MessageBox MB_ICONSTOP "Le dossier de cette installation autonome n'a pas pu etre confirme. Aucune suppression effectuee." /SD IDOK
    SetErrorLevel 1
    Quit
  ${EndIf}
  StrCpy $MaintenanceTool "$INSTDIR\Maintenance-Pilotage.exe"
FunctionEnd

Function CheckDirectory
  StrLen $0 "$LOCALAPPDATA\VHR Seniors Officiel"
  StrCpy $1 "$INSTDIR" $0
  StrCmp $1 "$LOCALAPPDATA\VHR Seniors Officiel" occupied
  IfFileExists "$INSTDIR\centre-pilotage.install" owned
  IfFileExists "$INSTDIR\*.*" 0 done
  FindFirst $0 $1 "$INSTDIR\*"
  loop:
    StrCmp $1 "" empty
    StrCmp $1 "." next
    StrCmp $1 ".." next
    FindClose $0
    Goto occupied
  next:
    FindNext $0 $1
    Goto loop
  empty:
    FindClose $0
    Goto done
  owned:
    FileOpen $0 "$INSTDIR\centre-pilotage.install" r
    FileRead $0 $1
    FileClose $0
    StrCmp $1 "${APP_ID}" done occupied
  occupied:
    MessageBox MB_ICONSTOP "Choisissez un dossier vide ou le dossier de cette installation autonome. Ne selectionnez pas le dossier du jeu, des sauvegardes ou d'un autre logiciel." /SD IDOK
    SetErrorLevel 1
    Abort
  done:
FunctionEnd

!macro StopOwnedProcesses
  nsExec::ExecToStack '"$MaintenanceTool" --check "$INSTDIR"'
  Pop $0
  Pop $1
  DetailPrint "$1"
  ${If} $0 = 2
    MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "Cette installation du centre de pilotage est ouverte. Continuer arretera ses processus et ses seances actives. Les autres installations et logiciels ne seront pas arretes." /SD IDCANCEL IDOK stop
    SetErrorLevel 1
    Abort
    stop:
    nsExec::ExecToStack '"$MaintenanceTool" --stop "$INSTDIR"'
    Pop $0
    Pop $1
    DetailPrint "$1"
  ${EndIf}
  ${If} $0 != 0
    MessageBox MB_ICONSTOP "Impossible de fermer cette installation. Fermez-la puis reessayez." /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
!macroend

Function CheckWebView
  StrCpy $2 0
  SetRegView 32
  ReadRegStr $0 HKLM "${EDGE_KEY}" "pv"
  ${VersionCompare} "$0" "0.0.0.0" $1
  ${If} $1 = 1
    StrCpy $2 1
  ${EndIf}
  ReadRegStr $0 HKCU "${EDGE_KEY}" "pv"
  ${VersionCompare} "$0" "0.0.0.0" $1
  ${If} $1 = 1
    StrCpy $2 1
  ${EndIf}
  SetRegView 64
  ReadRegStr $0 HKCU "${EDGE_KEY}" "pv"
  ${VersionCompare} "$0" "0.0.0.0" $1
  ${If} $1 = 1
    StrCpy $2 1
  ${EndIf}
FunctionEnd

Section "Centre de pilotage" SEC_MAIN
  Call CheckDirectory
  !insertmacro StopOwnedProcesses

  ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full" "Release"
  ${If} $0 < 528040
    DetailPrint "Installation de Microsoft .NET Framework 4.8 (autorisation administrateur requise)..."
    SetOutPath "$PLUGINSDIR"
    SetCompress off
    File /oname=ndp48.exe "${DOTNET_RUNTIME}"
    SetCompress auto
    nsExec::ExecToStack '"$MaintenanceTool" --install-framework "$PLUGINSDIR\ndp48.exe"'
    Pop $0
    Pop $1
    DetailPrint "$1"
    ${If} $0 = 3010
    ${OrIf} $0 = 1641
      SetRebootFlag true
    ${ElseIf} $0 != 0
      MessageBox MB_ICONSTOP "L'installation de .NET Framework a echoue ou a ete annulee (code $0). Le centre de pilotage n'a pas ete installe." /SD IDOK
      SetErrorLevel 1
      Abort
    ${EndIf}
    ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full" "Release"
    ${If} $0 < 528040
      MessageBox MB_ICONSTOP ".NET Framework 4.8 n'est pas encore disponible. Redemarrez Windows puis relancez cet installateur." /SD IDOK
      SetErrorLevel 1
      Abort
    ${EndIf}
  ${EndIf}

  Call CheckWebView
  ${If} $2 = 0
    DetailPrint "Installation de Microsoft WebView2 Evergreen..."
    SetOutPath "$PLUGINSDIR"
    SetCompress off
    File /oname=WebView2.exe "${WEBVIEW_RUNTIME}"
    SetCompress auto
    ExecWait '"$PLUGINSDIR\WebView2.exe" /silent /install' $0
    ${If} $0 = 3010
      SetRebootFlag true
    ${ElseIf} $0 != 0
      MessageBox MB_ICONSTOP "L'installation de WebView2 a echoue (code $0). Le centre de pilotage n'a pas ete installe." /SD IDOK
      SetErrorLevel 1
      Abort
    ${EndIf}
    Call CheckWebView
    ${If} $2 = 0
      MessageBox MB_ICONSTOP "WebView2 n'est pas disponible. Contactez l'assistance." /SD IDOK
      SetErrorLevel 1
      Abort
    ${EndIf}
  ${EndIf}

  ClearErrors
  SetOutPath "$INSTDIR"
  FileOpen $0 "$INSTDIR\centre-pilotage.install" w
  FileWrite $0 "${APP_ID}"
  FileClose $0
  !include "${INSTALL_FILES}"
  WriteUninstaller "$INSTDIR\Desinstaller.exe"
  CreateDirectory "$SMPROGRAMS\VHR Seniors - Centre de pilotage"
  CreateShortCut "$DESKTOP\VHR Seniors - Centre de pilotage.lnk" "$INSTDIR\VHR Seniors Pilotage.exe" "" "$INSTDIR\VHR-Seniors-logo.ico"
  CreateShortCut "$SMPROGRAMS\VHR Seniors - Centre de pilotage\Centre de pilotage.lnk" "$INSTDIR\VHR Seniors Pilotage.exe" "" "$INSTDIR\VHR-Seniors-logo.ico"
  CreateShortCut "$SMPROGRAMS\VHR Seniors - Centre de pilotage\Desinstaller.lnk" "$INSTDIR\Desinstaller.exe"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayName" "VHR Seniors - Centre de pilotage"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "Publisher" "VHR Dashboard"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\VHR-Seniors-logo.ico"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\Desinstaller.exe"'
  WriteRegStr HKCU "${UNINSTALL_KEY}" "QuietUninstallString" '"$INSTDIR\Desinstaller.exe" /S'
  WriteRegStr HKCU "${UNINSTALL_KEY}" "URLInfoAbout" "https://www.vhr-dashboard-site.com/vhr-seniors"
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoRepair" 1
  IfErrors 0 success
    MessageBox MB_ICONSTOP "L'installation est incomplete. Relancez cet installateur pour la terminer." /SD IDOK
    SetErrorLevel 1
    Abort
  success:
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "EstimatedSize" $0
SectionEnd

!macro RemoveOwnedFile RELATIVE
  ClearErrors
  Delete "$INSTDIR\${RELATIVE}"
  ${If} ${Errors}
    StrCpy $RemoveFailed 1
  ${EndIf}
!macroend

Section "Uninstall"
  !insertmacro StopOwnedProcesses
  StrCpy $RemoveFailed 0
  !include "${UNINSTALL_FILES}"
  ${If} $RemoveFailed = 1
    MessageBox MB_ICONSTOP "Certains composants n'ont pas pu etre supprimes. Fermez les programmes qui les utilisent, puis relancez la desinstallation. Vos donnees sont conservees." /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
  Delete "$INSTDIR\Maintenance-Pilotage.exe"
  Delete "$INSTDIR\centre-pilotage.install"
  Delete "$DESKTOP\VHR Seniors - Centre de pilotage.lnk"
  Delete "$SMPROGRAMS\VHR Seniors - Centre de pilotage\Centre de pilotage.lnk"
  Delete "$SMPROGRAMS\VHR Seniors - Centre de pilotage\Desinstaller.lnk"
  RMDir "$SMPROGRAMS\VHR Seniors - Centre de pilotage"
  DeleteRegKey HKCU "${UNINSTALL_KEY}"
  Delete "$INSTDIR\Desinstaller.exe"
  RMDir "$INSTDIR"
  DetailPrint "Parametres, sauvegardes, associations et fichiers personnels conserves."
SectionEnd
