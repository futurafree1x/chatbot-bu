@echo off
rem Starts the server and the client together, with the client open to other devices on
rem the same Wi-Fi (e.g. a phone): open the "Network:" address it prints.
rem Double-click this file, or run "dev-host" in a terminal in this folder. Ctrl+C stops both.
rem If a phone can't connect, allow Node.js through Windows Firewall for private networks.

rem Run from the repo root, wherever the file was started from.
cd /d "%~dp0"

npx concurrently -n server,client -c blue,magenta "npm run dev -w server" "npm run dev -w client -- --host"

rem Keep the window open if something went wrong, so the error can be read.
if errorlevel 1 pause
