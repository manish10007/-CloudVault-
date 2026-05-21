#!/bin/bash

echo "╔══════════════════════════════════════════════╗"
echo "║    CloudVault – Distributed File Storage     ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# Check prerequisites
if ! command -v python3 &> /dev/null; then
  echo "❌ Python 3 is required. Install from https://python.org"
  exit 1
fi

if ! command -v node &> /dev/null; then
  echo "❌ Node.js is required. Install from https://nodejs.org"
  exit 1
fi

echo "Starting services..."
echo ""

# Start backend in background
(
  cd backend
  python3 -m venv venv 2>/dev/null
  source venv/bin/activate
  pip install -r requirements.txt -q
  echo "🚀 Backend starting on http://localhost:8000"
  uvicorn app.main:app --host 0.0.0.0 --port 8000
) &
BACKEND_PID=$!

# Wait a bit for backend to start
sleep 3

# Start frontend in background
(
  cd frontend
  npm install -q
  echo "🎨 Frontend starting on http://localhost:5173"
  npm run dev
) &
FRONTEND_PID=$!

echo ""
echo "✅ CloudVault is running!"
echo "   Frontend: http://localhost:5173"
echo "   Backend:  http://localhost:8000"
echo "   API Docs: http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop all services"
echo ""

# Wait and cleanup on exit
trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null" EXIT
wait
