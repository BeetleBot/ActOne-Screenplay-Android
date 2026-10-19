# PowerShell script to launch Tauri Android dev with automatic ADB reverse port forwarding

$ErrorActionPreference = "Continue"

# Locate adb
$adb = "adb"
if (-not (Get-Command adb -ErrorAction SilentlyContinue)) {
    $sdkAdb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
    if (Test-Path $sdkAdb) {
        $adb = $sdkAdb
    }
}

# Reverse port 5173 over ADB so localhost on the device maps to Vite on the host PC
try {
    & $adb reverse tcp:5173 tcp:5173 2>$null
    Write-Host "[ActOne] ADB reverse port forwarding set: 127.0.0.1:5173 -> host:5173" -ForegroundColor Green
} catch {
    Write-Warning "[ActOne] Could not run adb reverse. Make sure a device or emulator is connected."
}

# Launch Tauri Android Dev with host 127.0.0.1
& npx tauri android dev --host 127.0.0.1 $args
