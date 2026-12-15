@echo off
echo powershell (once)
echo Install-Module ImportExcel -Scope CurrentUser
pause
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0xlsx-to-csv.ps1"
pause