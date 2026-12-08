@echo off
rem Error demo: starts the server and the client, and opens the app in the browser with a
rem panel on the left that turns on every error the app handles, one at a time (FR 6.1,
rem NFR-17). Press the arrow to fix the current error, then again for the next one.
rem The errors are faked in the browser; the real server keeps running.
rem Double-click this file, or run "demo-errors" in a terminal in this folder. Ctrl+C stops both.

rem Run from the repo root, wherever the file was started from.
cd /d "%~dp0"

rem Shows the demo panel (client/src/demo/ErrorDemo.tsx). Without it the app is normal.
set VITE_DEMO_ERRORS=true

npx concurrently -n server,client -c blue,magenta "npm run dev -w server" "npm run dev -w client -- --open"

rem Keep the window open if something went wrong, so the error can be read.
if errorlevel 1 pause
