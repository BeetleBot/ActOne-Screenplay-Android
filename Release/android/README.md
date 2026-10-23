# ActOne Screenplay Android Build Scripts

## Run in an Android emulator

Start the virtual device in Android Studio, then run `npm run android:dev` from the project root. The script finds the Android SDK in `ANDROID_HOME`, `ANDROID_SDK_ROOT`, or the standard user SDK location, and forwards port 5173 so the emulator can reach Vite. If the SDK is elsewhere, set `ANDROID_HOME` to its directory before running the command.

## Development APK

Run `build-dev.bat` to create the existing development/test APK in `Release/artifacts/`.

## Signed release APK

Run `build-release.bat` to build an optimized arm64 APK, sign it, and verify the signature. The result is saved in `Release/signed artifacts/`.

Release builds explicitly enable `custom-protocol` to embed the frontend. Cargo also enables it by default for standalone Android Studio builds; `tauri android dev` disables it for live development. The Rust build rejects release builds that would load the development server instead of bundled assets.

The signing key and its password file are kept in the ignored `Release/key/` folder. Pass their folder to the script with `-SigningDirectory`, for example `powershell -ExecutionPolicy Bypass -File .\Release\android\build-release.ps1 -SigningDirectory "D:\ActOne Signing"`. To publish an update users can install over their existing app, keep using the same key and alias (`actone`) for every release. Anyone with both files can sign an app as you, so do not share them publicly.

The release script expects Android SDK at `C:\Users\nkr\AppData\Local\Android\Sdk` and Android Studio's Java runtime at `C:\Program Files\Android\Android Studio\jbr`.
