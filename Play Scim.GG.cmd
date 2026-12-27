@echo off
rem Double-click this file to play. It installs what is missing, then opens the game in your browser.
title Scim.GG
if not exist "%~dp0scripts\play.ps1" echo.
if not exist "%~dp0scripts\play.ps1" echo   Please unpack the ZIP first: right-click it, choose "Extract All",
if not exist "%~dp0scripts\play.ps1" echo   then open the new folder and double-click "Play Scim.GG" there.
if not exist "%~dp0scripts\play.ps1" echo.
if not exist "%~dp0scripts\play.ps1" pause
if not exist "%~dp0scripts\play.ps1" exit /b 1
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\play.ps1" %*
if errorlevel 1 pause
