Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!insertmacro GetOptions

; Sürüm package.json ile aynı olmalı (tests/e2e/tier1_features/f14_packaging.test.ts doğrular).
; Farklı bir sürüm için: makensis -DVERSION=x.y.z installer.nsi
!ifndef VERSION
  !define VERSION "1.1.1"
!endif

Name "BulutBot"
OutFile "release\BulutBot_Kurulum_${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Programs\BulutBot"
InstallDirRegKey HKCU "Software\BulutBot" "Install_Dir"
RequestExecutionLevel user

; İkon Ayarları
!define MUI_ICON "build\icon.ico"
!define MUI_UNICON "build\icon.ico"
!define MUI_ABORTWARNING

; Kurulum Sihirbazı Adımları (Next -> Next -> Dizin Seçimi -> Kur)
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_RUN "$INSTDIR\BulutBot.exe"
!define MUI_FINISHPAGE_RUN_TEXT "BulutBot uygulamasını hemen başlat"
!insertmacro MUI_PAGE_FINISH

; Kaldırıcı Sayfaları
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "Turkish"

Section "BulutBot (Gerekli)"
  SectionIn RO
  SetOutPath "$INSTDIR"
  File /r "release\win-unpacked\*.*"
  
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\BulutBot" "Install_Dir" "$INSTDIR"
  
  ; Masaüstü ve Başlat Menüsü Kısayolları
  CreateDirectory "$SMPROGRAMS\BulutBot"
  CreateShortcut "$SMPROGRAMS\BulutBot\BulutBot.lnk" "$INSTDIR\BulutBot.exe" "" "$INSTDIR\BulutBot.exe" 0
  CreateShortcut "$SMPROGRAMS\BulutBot\Kaldır.lnk" "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\BulutBot.lnk" "$INSTDIR\BulutBot.exe" "" "$INSTDIR\BulutBot.exe" 0
  
  ; Windows Denetim Masası Program Ekle/Kaldır Kayıtları
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BulutBot" "DisplayName" "BulutBot"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BulutBot" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BulutBot" "DisplayIcon" '"$INSTDIR\BulutBot.exe"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BulutBot" "Publisher" "BulutBot"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BulutBot" "DisplayVersion" "${VERSION}"
SectionEnd

; electron-updater güncellemeyi sessiz kurar ("/S --updated --force-run").
; Sessiz kurulumda bitiş sayfası çalışmadığı için uygulamayı burada yeniden başlatırız.
Function .onInstSuccess
  ${If} ${Silent}
    ${GetOptions} $CMDLINE "--force-run" $0
    ${IfNot} ${Errors}
      Exec '"$INSTDIR\BulutBot.exe"'
    ${EndIf}
  ${EndIf}
FunctionEnd

Section "Uninstall"
  Delete "$DESKTOP\BulutBot.lnk"
  Delete "$SMPROGRAMS\BulutBot\*.*"
  RMDir "$SMPROGRAMS\BulutBot"
  
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BulutBot"
SectionEnd
