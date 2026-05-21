#!/bin/bash
echo "🔧 Setting up CloudVault Frontend..."
cd "$(dirname "$0")"

# Install dependencies
npm install

echo ""
echo "🚀 Starting CloudVault Frontend on http://localhost:5173"
echo ""

# Run dev server
npm run dev
