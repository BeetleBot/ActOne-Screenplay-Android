param(
    [ValidateSet("aarch64", "universal", "x86_64", "all")]
    [string]$Target = "aarch64",
    [switch]$ReleaseMode,
    [string]$Version = ""
)

$ErrorActionPreference = "Stop"

$ProjectRoot = Resolve-Path "$PSScriptRoot\..\.."
$ArtifactsDir = "$ProjectRoot\Release\artifacts"

function Write-Step($msg) { Write-Host "`n==> $msg" -ForegroundColor Cyan }

# Ensure artifacts directory exists
if (-not (Test-Path $ArtifactsDir)) {
    New-Item -ItemType Directory -Path $ArtifactsDir -Force | Out-Null
}

# --- Detect version ---
if (-not $Version) {
    $pkg = Get-Content "$ProjectRoot\package.json" | ConvertFrom-Json
    $Version = $pkg.version
}

Write-Step "Building ActOne Screenplay ARM APK v$Version ($Target - $(if ($ReleaseMode) { 'Release' } else { 'Debug Test APK' }))"

# --- Run Tauri Android Build ---
Push-Location $ProjectRoot
try {
    $tauriArgs = @("run", "tauri", "--", "android", "build", "--apk")
    if (-not $ReleaseMode) {
        $tauriArgs += "--debug"
    }

    if ($Target -eq "aarch64") {
        # Always build specific ARM64 split ABI for physical Android devices
        $tauriArgs += @("--target", "aarch64", "--split-per-abi")
    } elseif ($Target -eq "x86_64") {
        $tauriArgs += @("--target", "x86_64", "--split-per-abi")
    } elseif ($Target -eq "all") {
        $tauriArgs += "--split-per-abi"
    }

    Write-Host "Executing: npm $($tauriArgs -join ' ')" -ForegroundColor DarkGray
    & npm.cmd @tauriArgs
    if ($LASTEXITCODE -ne 0) {
        throw "Tauri build failed with exit code $LASTEXITCODE"
    }
} finally {
    Pop-Location
}

# --- Locate generated APK(s) ---
Write-Step "Copying generated ARM APK to artifacts folder"

$BuildOutputsDir = "$ProjectRoot\src-tauri\gen\android\app\build\outputs\apk"
if (-not (Test-Path $BuildOutputsDir)) {
    throw "Build outputs directory not found: $BuildOutputsDir"
}

# Look specifically for arm64 APK if target is aarch64
$candidateApks = Get-ChildItem -Path $BuildOutputsDir -Recurse -Filter "*.apk"

if ($Target -eq "aarch64") {
    $armApks = $candidateApks | Where-Object { $_.FullName -match "arm64" }
    if ($armApks) {
        $candidateApks = $armApks
    }
}

$generatedApk = $candidateApks | Sort-Object LastWriteTime -Descending | Select-Object -First 1

if (-not $generatedApk) {
    throw "No APK files found in $BuildOutputsDir"
}

$modeTag = if ($ReleaseMode) { "release" } else { "test" }
$destFileName = "ActOne-Screenplay-Android-$Version-arm64-$modeTag.apk"
$destPath = Join-Path $ArtifactsDir $destFileName

Copy-Item -Path $generatedApk.FullName -Destination $destPath -Force
$sizeMB = [math]::Round($generatedApk.Length / 1MB, 2)

# --- Summary ---
Write-Step "Done! ARM APK copied to artifacts folder:"
Write-Host "  File: $destFileName ($sizeMB MB)" -ForegroundColor Green
Write-Host "  Path: $destPath" -ForegroundColor DarkGray

Write-Host "`nTo install on your connected Android device/tablet via USB:" -ForegroundColor Yellow
Write-Host "  adb install -r `"$destPath`"`n" -ForegroundColor White
