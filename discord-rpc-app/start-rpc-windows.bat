@echo off
title Plenrip Audio Discord RPC Bridge
cd /d "%~dp0"

where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
  echo [ERROR] Node.js 18+ was not found on PATH.
  echo Download Node.js LTS from https://nodejs.org/ and run this script again.
  pause
  exit /b 1
)

echo Starting Plenrip Audio Discord Rich Presence Bridge...
node "%~dp0discord-rpc.js" %*

if %ERRORLEVEL% NEQ 0 (
  echo.
  echo Bridge exited with code %ERRORLEVEL%.
  pause
)
