# ActOne Screenplay Android Build Scripts

## Development APK

Run `build-dev.bat` to create the existing development/test APK in `Release/artifacts/`.

## Signed release APK

Run `build-release.bat` to build an optimized arm64 APK, sign it, and verify the signature. The result is saved in `Release/signed artifacts/`.

The signing key and its password file are kept in the ignored `Release/key/` folder. Pass their folder to the script with `-SigningDirectory`, for example `powershell -ExecutionPolicy Bypass -File .\Release\android\build-release.ps1 -SigningDirectory "D:\ActOne Signing"`. To publish an update users can install over their existing app, keep using the same key and alias (`actone`) for every release. Anyone with both files can sign an app as you, so do not share them publicly.

The release script expects Android SDK at `C:\Users\nkr\AppData\Local\Android\Sdk` and Android Studio's Java runtime at `C:\Program Files\Android\Android Studio\jbr`.
