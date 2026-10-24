@echo off
setlocal EnableDelayedExpansion
echo ============================================
echo      ActOne Screenplay Signed Release APK
echo ============================================
echo.

rem Read current version from package.json
for /f "usebackq tokens=*" %%i in (`node -e "try { console.log(require('./package.json').version); } catch(e) { console.log('0.1.0'); }"` ) do set "CURRENT_VERSION=%%i"

echo Current version: !CURRENT_VERSION!
set /p "TARGET_VERSION=Enter release version [!CURRENT_VERSION!]: "
if "!TARGET_VERSION!"=="" set "TARGET_VERSION=!CURRENT_VERSION!"

echo.
echo Target version: !TARGET_VERSION!
echo.

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-release.ps1" -Version "!TARGET_VERSION!" %*
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" (
  echo.
  echo Release build failed with exit code %RESULT%.
)
echo.
pause
exit /b %RESULT%
