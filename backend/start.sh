#!/bin/bash
echo "🔧 Setting up CloudVault Backend..."
cd "$(dirname "$0")"

# Create virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

echo ""
echo "🚀 Starting CloudVault Backend on http://localhost:8000"
echo "📖 API Docs: http://localhost:8000/docs"
echo ""

# Run the server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
