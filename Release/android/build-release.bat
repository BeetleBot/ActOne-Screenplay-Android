@echo off
setlocal
echo ============================================
echo      ActOne Screenplay Signed Release APK
echo ============================================
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-release.ps1" %*
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" (
  echo.
  echo Release build failed with exit code %RESULT%.
)
echo.
pause
exit /b %RESULT%
