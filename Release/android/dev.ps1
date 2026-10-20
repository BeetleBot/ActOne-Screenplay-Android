# Launch Tauri Android dev with ADB forwarding for the local Vite server.

$sdkCandidates = @(
    $env:ANDROID_HOME
    $env:ANDROID_SDK_ROOT
    $(if ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA "Android\Sdk" })
    $(if ($env:USERPROFILE) { Join-Path $env:USERPROFILE "AppData\Local\Android\Sdk" })
) | Where-Object { $_ } | Select-Object -Unique

$sdkPath = $sdkCandidates | Where-Object {
    Test-Path -LiteralPath (Join-Path $_ "platform-tools\adb.exe")
} | Select-Object -First 1

if (-not $sdkPath) {
    Write-Error "Android SDK with platform-tools was not found. Set ANDROID_HOME to your SDK directory."
    exit 1
}

$env:ANDROID_HOME = $sdkPath
$env:ANDROID_SDK_ROOT = $sdkPath
$adb = Join-Path $sdkPath "platform-tools\adb.exe"

Write-Host "[ActOne] Using Android SDK: $sdkPath"

# Forward localhost on a connected emulator or device to the Vite server.
& $adb reverse tcp:5173 tcp:5173 2>$null
if ($LASTEXITCODE -eq 0) {
    Write-Host "[ActOne] ADB reverse port forwarding set: 127.0.0.1:5173 -> host:5173" -ForegroundColor Green
} else {
    Write-Error "ADB reverse failed. Start one emulator in Android Studio, then rerun this command."
    exit 1
}

& npx.cmd tauri android dev --host 127.0.0.1 $args
exit $LASTEXITCODE
