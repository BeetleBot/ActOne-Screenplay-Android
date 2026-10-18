@echo off
cls
echo ============================================
echo        ActOne Mobile ARM APK Builder
echo ============================================
echo.
powershell -ExecutionPolicy Bypass -File "%~dp0build-apk.ps1" -Target aarch64
pause
exit /b
