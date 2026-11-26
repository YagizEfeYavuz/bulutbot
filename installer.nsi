Unicode true
!include "MUI2.nsh"

Name "BulutBot"
OutFile "release\BulutBot_Kurulum_1.0.0.exe"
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
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BulutBot" "DisplayVersion" "1.0.0"
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\BulutBot.lnk"
  Delete "$SMPROGRAMS\BulutBot\*.*"
  RMDir "$SMPROGRAMS\BulutBot"
  
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\BulutBot"
SectionEnd
