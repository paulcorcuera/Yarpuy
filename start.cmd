@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -Live %*
if errorlevel 1 pause
