#!/bin/bash
echo ""
echo "============================================"
echo "  SAI LOUNGE POS - STARTING UP..."
echo "============================================"
echo ""

cd "$(dirname "$0")/backend"

if [ ! -d "node_modules" ]; then
  echo "First time setup - installing required files..."
  echo "This only happens once and may take a few minutes."
  echo ""
  npm install
  echo ""
fi

echo "Starting the system, please wait..."
echo ""
echo "Once you see 'Server listening', open your browser and go to:"
echo ""
echo "    http://localhost:3001"
echo ""
echo "Keep this window OPEN while you use the POS."
echo "Closing this window will shut the system down."
echo ""
echo "============================================"
echo ""

node server.js
