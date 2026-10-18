# ActOne Screenplay Android Release Scripts

Automated scripts to build, export, and place the ARM APK for physical Android phones and tablets into `Release/artifacts/`.

## Quick Start

### Option 1: Double-click Batch Launcher (Windows)
Double-click [`build.bat`](build.bat) in this directory. It automatically builds the ARM APK and copies it to `Release/artifacts/`.

### Option 2: npm Script (from project root)
```bash
npm run build:apk
```

### Option 3: PowerShell
```powershell
.\Release\android\build-apk.ps1
```

## Output Artifacts

Exported APK is saved to:
```
Release/artifacts/ActOne-Screenplay-Android-0.1.0-arm64-test.apk
```

## Installing on Device

### Via USB / ADB
```powershell
adb install -r "Release/artifacts/ActOne-Screenplay-Android-0.1.0-arm64-test.apk"
```

### Direct Sideloading
1. Copy `ActOne-Screenplay-Android-0.1.0-arm64-test.apk` to your phone or tablet (via Google Drive, USB, etc.).
2. Open the file on your device and tap Install.
