#!/bin/bash
# USD Client Hunter AI — One-Command Setup Script
# Run: chmod +x SETUP.sh && ./SETUP.sh

set -e

echo ""
echo "💰 USD Client Hunter AI — Setup"
echo "================================"
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
  echo "❌ Node.js is not installed. Please install from https://nodejs.org"
  exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
  echo "❌ Node.js 18+ required. Current version: $(node -v)"
  exit 1
fi

echo "✅ Node.js $(node -v) detected"

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
npm install --legacy-peer-deps

# Create .env if not exists
if [ ! -f .env ]; then
  echo ""
  echo "📝 Creating .env file..."
  echo 'DATABASE_URL="file:./dev.db"' > .env
  echo "✅ .env created with SQLite database"
fi

# Run migrations
echo ""
echo "🗄️  Setting up database..."
npx prisma migrate dev --name init --skip-generate
npx prisma generate

# Seed demo data
echo ""
echo "🌱 Adding demo leads..."
npx ts-node --compiler-options '{"module":"CommonJS"}' scripts/seed.ts

echo ""
echo "🎉 Setup complete!"
echo ""
echo "🚀 Start the app:"
echo "   npm run dev"
echo ""
echo "🌐 Open in browser:"
echo "   http://localhost:3000"
echo ""
echo "📊 Your dashboard will show:"
echo "   - 10 demo leads from 10 countries"
echo "   - Pre-scored and analyzed"
echo "   - Personalized messages ready to copy"
echo "   - Top 3 USD opportunities today"
echo ""
