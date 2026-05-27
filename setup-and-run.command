#!/bin/bash
# USD Client Hunter AI — Full Setup & Run
# Double-click this file to set up and start the app

cd "$(dirname "$0")"

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║   USD Client Hunter AI — Setup & Launch      ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

echo "📦 Step 1/5: Installing dependencies..."
npm install
echo ""

echo "🔧 Step 2/5: Generating Prisma client..."
npx prisma generate
echo ""

echo "🗄️  Step 3/5: Running database migrations (init + Phase 5 reply tracking)..."
npx prisma migrate dev --name init 2>/dev/null || true
npx prisma migrate dev --name phase5_reply_tracking 2>/dev/null || true
echo ""

echo "🌱 Step 4/5: Seeding demo data..."
npx tsx scripts/seed.ts
echo ""

echo "🏗️  Step 5/5: Building for production..."
npm run build
echo ""

echo "🧪 Running Phase 5 safety tests..."
npm run reply:safety:test
echo ""

echo "✅ Setup complete! Starting dev server..."
echo "   → Opening http://localhost:3000/outreach  (Lead Assessment Dashboard)"
echo ""

# Open browser after 3s
(sleep 3 && open http://localhost:3000/outreach) &

npm run dev
