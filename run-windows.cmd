@echo off
setlocal EnableExtensions

set "ROOT_DIR=%~dp0"
set "BIN_DIR=%ROOT_DIR%bin"

cd /d "%ROOT_DIR%"

REM Prepend local portable bin\ folder to PATH for this session (no reboot or global PATH edit needed)
if not exist "%BIN_DIR%" mkdir "%BIN_DIR%"
set "PATH=%BIN_DIR%;%PATH%"

echo ========================================================
echo   Plenrip Audio - Windows Dependency Preflight
echo ========================================================
echo.

REM 1. Verify Node.js is installed
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js was not found in PATH.
    echo Please install Node.js LTS from:
    echo   https://nodejs.org/en/download
    echo After installing, reopen this script.
    echo.
    pause
    exit /b 1
)
for /f "delims=" %%V in ('node -v 2^>nul') do set "NODE_VER=%%V"
echo [OK] Node.js %NODE_VER%

REM 2. Check & auto-download yt-dlp.exe into local bin\ if missing
call :ensure_ytdlp

REM 3. Check & auto-download ffmpeg.exe and ffprobe.exe into local bin\ if missing
REM    Note: opustags.exe is NOT needed - pure Node.js Buffer + ffmpeg handles .opus cover embedding natively.
call :ensure_ffmpeg

REM 4. Check node_modules and run npm install automatically if missing
if not exist "%ROOT_DIR%node_modules\express" (
    echo [Preflight] node_modules missing. Running npm install...
    call npm install --no-audit --no-fund
    if errorlevel 1 (
        echo [ERROR] npm install failed. Check your network connection and try again.
        pause
        exit /b 1
    )
    echo [OK] npm dependencies installed
) else (
    echo [OK] node_modules present
)

echo.
call "%ROOT_DIR%scripts\run-windows.cmd" %*
exit /b %ERRORLEVEL%

:ensure_ytdlp
where yt-dlp >nul 2>&1
if not errorlevel 1 (
    echo [OK] yt-dlp is available
    exit /b 0
)
echo [Preflight] yt-dlp not found. Downloading latest official Windows yt-dlp.exe...
curl.exe -fL --retry 3 --connect-timeout 15 -o "%BIN_DIR%\yt-dlp.exe" "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe"
if errorlevel 1 (
    if exist "%BIN_DIR%\yt-dlp.exe" del /f /q "%BIN_DIR%\yt-dlp.exe" >nul 2>&1
    echo [WARN] Automatic yt-dlp.exe download failed. Check internet connection or install manually:
    echo        https://github.com/yt-dlp/yt-dlp/releases/latest
    exit /b 0
)
echo [OK] Installed portable yt-dlp.exe to "%BIN_DIR%\yt-dlp.exe"
exit /b 0

:ensure_ffmpeg
set "NEED_FFMPEG=0"
where ffmpeg >nul 2>&1
if errorlevel 1 set "NEED_FFMPEG=1"
where ffprobe >nul 2>&1
if errorlevel 1 set "NEED_FFMPEG=1"
if "%NEED_FFMPEG%"=="0" (
    echo [OK] ffmpeg and ffprobe are available
    exit /b 0
)

echo [Preflight] ffmpeg / ffprobe not found. Downloading portable Windows FFmpeg Essentials...
set "FFMPEG_TMP=%BIN_DIR%\_ffmpeg_tmp"
if exist "%FFMPEG_TMP%" rmdir /s /q "%FFMPEG_TMP%" >nul 2>&1
mkdir "%FFMPEG_TMP%"

curl.exe -fL --retry 2 --connect-timeout 20 -o "%FFMPEG_TMP%\ffmpeg.zip" "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip"
if not errorlevel 1 (
    echo [Preflight] Extracting ffmpeg.exe and ffprobe.exe...
    tar.exe -xf "%FFMPEG_TMP%\ffmpeg.zip" -C "%FFMPEG_TMP%"
    if not errorlevel 1 (
        for /r "%FFMPEG_TMP%" %%F in (ffmpeg.exe ffprobe.exe) do (
            copy /y "%%~fF" "%BIN_DIR%\" >nul 2>&1
        )
    )
)
if exist "%FFMPEG_TMP%" rmdir /s /q "%FFMPEG_TMP%" >nul 2>&1

set "NEED_FFMPEG=0"
where ffmpeg >nul 2>&1
if errorlevel 1 set "NEED_FFMPEG=1"
where ffprobe >nul 2>&1
if errorlevel 1 set "NEED_FFMPEG=1"
if "%NEED_FFMPEG%"=="0" (
    echo [OK] Installed portable ffmpeg.exe and ffprobe.exe to "%BIN_DIR%"
    exit /b 0
)

echo [Preflight] Portable zip unavailable; trying winget Gyan.FFmpeg...
where winget >nul 2>&1
if not errorlevel 1 (
    winget install --id Gyan.FFmpeg -e --accept-source-agreements --accept-package-agreements
    if exist "%LOCALAPPDATA%\Microsoft\WinGet\Links" (
        set "PATH=%LOCALAPPDATA%\Microsoft\WinGet\Links;%PATH%"
    )
)

where ffmpeg >nul 2>&1
if errorlevel 1 (
    echo [WARN] ffmpeg.exe is still unavailable. YTM audio conversion / cover embedding may fail.
) else (
    echo [OK] ffmpeg and ffprobe are ready
)
exit /b 0
