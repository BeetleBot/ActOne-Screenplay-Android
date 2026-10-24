param(
    [string]$Version = "",
    [string]$SigningDirectory = ""
)

$ErrorActionPreference = "Stop"
$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$SdkPath = "C:\Users\nkr\AppData\Local\Android\Sdk"
$JavaPath = "C:\Program Files\Android\Android Studio\jbr"
if (-not $SigningDirectory) { $SigningDirectory = Join-Path $ProjectRoot "Release\key" }
$KeyPath = Join-Path $SigningDirectory "actone-release.jks"
$CredentialsPath = Join-Path $SigningDirectory "actone-release-credentials.txt"
$SignedArtifactsDir = Join-Path $ProjectRoot "Release\signed artifacts"
$ApkSigner = Join-Path $SdkPath "build-tools\36.0.0\apksigner.bat"

if (-not $Version) {
    $currentPkgVersion = (Get-Content (Join-Path $ProjectRoot "package.json") -Raw | ConvertFrom-Json).version
    $promptVersion = Read-Host "Enter release version [$currentPkgVersion]"
    if ($promptVersion) {
        $Version = $promptVersion.Trim()
    } else {
        $Version = $currentPkgVersion
    }
}

# Synchronize version across repo files via Node.js
$updateScript = Join-Path $PSScriptRoot "update-version.js"
& node $updateScript $Version
if ($LASTEXITCODE -ne 0) { throw "Version synchronization failed with exit code $LASTEXITCODE" }

if (-not (Test-Path -LiteralPath $SdkPath)) { throw "Android SDK not found: $SdkPath" }
if (-not (Test-Path -LiteralPath $JavaPath)) { throw "Android Studio Java runtime not found: $JavaPath" }
if (-not (Test-Path -LiteralPath $KeyPath)) { throw "Release signing key not found: $KeyPath" }
if (-not (Test-Path -LiteralPath $CredentialsPath)) { throw "Signing credentials not found: $CredentialsPath" }
if (-not (Test-Path -LiteralPath $ApkSigner)) { throw "Android APK signer not found: $ApkSigner" }

$passwordEntry = Get-Content -LiteralPath $CredentialsPath | Where-Object { $_ -match '^Password: ' } | Select-Object -First 1
if (-not $passwordEntry) { throw "No keystore password was found in $CredentialsPath" }
$password = $passwordEntry.Substring("Password: ".Length)
$tempPasswordFile = Join-Path ([System.IO.Path]::GetTempPath()) ("actone-sign-" + [guid]::NewGuid().ToString("N") + ".txt")
[System.IO.File]::WriteAllText($tempPasswordFile, $password, [System.Text.UTF8Encoding]::new($false))

$tempPasswordFileAcl = Get-Acl -LiteralPath $tempPasswordFile
$tempPasswordFileAcl.SetAccessRuleProtection($true, $false)
$currentUser = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$tempPasswordFileAcl.SetOwner([System.Security.Principal.NTAccount]::new($currentUser))
$tempPasswordFileAcl.Access | ForEach-Object { $tempPasswordFileAcl.RemoveAccessRule($_) | Out-Null }
$rule = [System.Security.AccessControl.FileSystemAccessRule]::new($currentUser, "FullControl", "Allow")
$tempPasswordFileAcl.AddAccessRule($rule)
Set-Acl -LiteralPath $tempPasswordFile -AclObject $tempPasswordFileAcl

New-Item -ItemType Directory -Path $SignedArtifactsDir -Force | Out-Null
$signedApk = Join-Path $SignedArtifactsDir "ActOne-Screenplay-Android-$Version-arm64-release-signed.apk"

try {
    $env:ANDROID_HOME = $SdkPath
    $env:ANDROID_SDK_ROOT = $SdkPath
    $env:JAVA_HOME = $JavaPath
    Push-Location $ProjectRoot
    try {
        Write-Host "Building optimized arm64 release APK ($Version)..." -ForegroundColor Cyan
        & npm.cmd run tauri -- android build --target aarch64 --split-per-abi --apk --features custom-protocol
        if ($LASTEXITCODE -ne 0) { throw "Tauri Android release build failed with exit code $LASTEXITCODE" }
    } finally {
        Pop-Location
    }

    $releaseApkDir = Join-Path $ProjectRoot "src-tauri\gen\android\app\build\outputs\apk\arm64\release"
    $unsignedApk = Get-ChildItem -LiteralPath $releaseApkDir -Filter "*.apk" -File |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $unsignedApk) { throw "No arm64 release APK was found in $releaseApkDir" }

    Write-Host "Signing $($unsignedApk.Name)..." -ForegroundColor Cyan
    & $ApkSigner sign --ks $KeyPath --ks-key-alias actone --ks-pass "file:$tempPasswordFile" --out $signedApk $unsignedApk.FullName
    if ($LASTEXITCODE -ne 0) { throw "APK signing failed with exit code $LASTEXITCODE" }

    & $ApkSigner verify --verbose --print-certs $signedApk
    if ($LASTEXITCODE -ne 0) { throw "Signed APK verification failed with exit code $LASTEXITCODE" }

    $sizeMB = [math]::Round((Get-Item -LiteralPath $signedApk).Length / 1MB, 1)
    Write-Host "`nSigned APK ready: $signedApk ($sizeMB MB)" -ForegroundColor Green
    Write-Host "Signing key: $KeyPath"
    Write-Host "Signing credentials: $CredentialsPath"
} finally {
    Remove-Item -LiteralPath $tempPasswordFile -Force -ErrorAction SilentlyContinue
    $password = $null
}
