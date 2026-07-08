@echo off
title Sai Lounge POS
color 0A
echo.
echo  ============================================
echo    SAI LOUNGE POS - STARTING UP...
echo  ============================================
echo.

cd backend

if not exist node_modules (
    echo  First time setup - installing required files...
    echo  This only happens once and may take a few minutes.
    echo.
    call npm install
    echo.
)

echo  Starting the system, please wait...
echo.
echo  Once you see "Server listening", open your browser and go to:
echo.
echo      http://localhost:3001
echo.
echo  Keep this black window OPEN while you use the POS.
echo  Closing this window will shut the system down.
echo.
echo  ============================================
echo.

node server.js

pause
