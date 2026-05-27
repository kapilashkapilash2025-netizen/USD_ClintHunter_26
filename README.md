# 💰 USD Client Hunter AI

> Find, analyze, score, and contact USD-paying international clients every day.

A professional SaaS-style dashboard for freelance web developers targeting $100–$2000+ projects from businesses in the US, UK, Canada, Australia, UAE, Singapore, and more.

---

## ⚡ Quick Start (5 Minutes)

### 1. Prerequisites
- Node.js 18+ installed
- npm or yarn

### 2. Install
```bash
# Navigate to project
cd usd-client-hunter-ai

# Install dependencies
npm install

# Create environment file
echo 'DATABASE_URL="file:./dev.db"' > .env
```

### 3. Setup Database
```bash
# Run migrations (creates SQLite database)
npx prisma migrate dev --name init

# Seed with 10 demo leads from 10 countries
npm run db:seed
```

### 4. Start the App
```bash
npm run dev
```

Open **http://localhost:3000** → You'll see the dashboard with 10 analyzed demo leads.

---

## 📱 Pages & Features

| Page | URL | Purpose |
|------|-----|---------|
| **Dashboard** | `/dashboard` | Daily overview + top 3 opportunities |
| **Opportunities** | `/opportunities` | All hot USD leads ranked by score |
| **All Leads** | `/leads` | Full database with filters |
| **Import** | `/import` | Add leads via manual form, CSV, or bulk paste |
| **Analyze** | `/analyze` | Run AI scoring on all leads |
| **Messages** | `/messages` | View and copy all outreach messages |
| **Pipeline** | `/pipeline` | Kanban board to track progress |
| **Proposals** | `/proposals` | Ready-to-send proposal drafts |
| **Reports** | `/reports` | Daily report + revenue calculator |
| **Settings** | `/settings` | Configure API keys, export data |

### Email Outreach Module (Phase 2)

| Page | URL | Purpose |
|------|-----|---------|
| **Outreach Overview** | `/outreach` | Daily stats, workflow guide, generate drafts |
| **Draft Queue** | `/outreach/drafts` | Review, approve, edit, and send email drafts |
| **Sent** | `/outreach/sent` | All sent emails + reply status |
| **Replies** | `/outreach/replies` | Log and classify inbound replies |
| **Follow-ups** | `/outreach/followups` | Pending follow-up tasks |
| **Email Settings** | `/settings/email` | Provider, API key, limits, signature |

---

## 📧 Email Outreach Setup

### Step 1 — Choose Your Email Provider

#### Option A: Resend (Recommended — easiest setup, free tier)
1. Sign up at [resend.com](https://resend.com)
2. Go to **API Keys** → **Create API Key**
3. Verify your sending domain (or use resend's shared domain for testing)
4. Add to `.env`:
```bash
RESEND_API_KEY=re_xxxxxxxxxx
```

#### Option B: SendGrid
1. Sign up at [sendgrid.com](https://sendgrid.com)
2. Go to **Settings → API Keys → Create API Key** (Mail Send permission)
3. Add to `.env`:
```bash
SENDGRID_API_KEY=SG.xxxxxxxxxx
```

#### Option C: Gmail API (OAuth2)
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a project → Enable **Gmail API**
3. Create OAuth2 credentials (Desktop app)
4. Use [OAuth2 Playground](https://developers.google.com/oauthplayground) to get a refresh token
5. Add to `.env`:
```bash
GMAIL_CLIENT_ID=your_client_id
GMAIL_CLIENT_SECRET=your_client_secret
GMAIL_REFRESH_TOKEN=your_refresh_token
```

#### Option D: Mailgun
1. Sign up at [mailgun.com](https://mailgun.com)
2. Add and verify your sending domain
3. Add to `.env`:
```bash
MAILGUN_API_KEY=your_mailgun_key
MAILGUN_DOMAIN=mg.yourdomain.com
```

### Step 2 — Configure Email Settings in the App
1. Open `/settings/email`
2. Select your provider
3. Enter your **From Email**, **From Name**, and **API Key**
4. Set **Daily Send Limit** (start with 15–20/day)
5. Click **Save Settings**

### Step 3 — Run the Email Workflow
See the **Daily Outreach Workflow** section below.

---

## 🛡️ Safety Rules (Always Enforced)

Every email sent goes through 5 mandatory checks:

| Check | What it verifies |
|-------|-----------------|
| ✅ Has Email | Lead has a valid email address |
| ✅ Personalized | Email body contains the business name |
| ✅ Not Duplicate | Lead is not marked Do Not Contact |
| ✅ Daily Limit | You haven't hit your daily send cap |
| ✅ Lead Quality | Lead is classified Hot USD Lead or Good USD Lead (score ≥ 50) |

If any check fails, the email is blocked. You can see exactly which check failed and why.

---

## 🗓️ Daily Workflow — How to Get 3 USD Client Opportunities

### Morning (30 minutes)

**Step 1: Find 20–50 leads** (10–15 min)
Search for leads using these methods:
- Google Maps: `restaurant near [US city]` → note businesses without good websites
- Instagram: `#salon[city]` or `#dentist[city]` → find businesses with weak digital presence
- Upwork: Browse posted projects in web development
- Reddit: r/smallbusiness, r/entrepreneur — people asking about websites

**Step 2: Import your leads** (5 min)
1. Go to `/import`
2. Use **Bulk Paste** tab — paste business names one per line
3. Format: `Business Name | Category | Country | City | Website`
4. Click **Preview** then **Import All**

**Step 3: Analyze leads** (2 min)
1. Go to `/analyze`
2. Click **Analyze All Leads Now**
3. Wait ~10 seconds

**Step 4: Check Opportunities** (5 min)
1. Go to `/opportunities`
2. See your hot USD leads ranked by score
3. Review the **top 3**

**Step 5: Generate email drafts** (2 min)
1. Go to `/outreach`
2. Click **Generate Drafts**
3. Personalized emails are auto-created for all hot/good leads

**Step 6: Review the draft queue** (10 min)
1. Go to `/outreach/drafts`
2. Click each draft — read it carefully
3. Check that all 5 safety checks pass ✅
4. Click **Approve** if it's good, or **Edit** to refine
5. Click **Send** on approved drafts

**Step 7: Generate daily report** (1 min)
1. Go to `/reports`
2. Click **Generate Today's Report**
3. Or go to `/outreach` to see today's email stats

---

### Evening (10 minutes)

**Check for replies and follow up:**
1. Go to `/outreach/replies`
2. Log any replies you received — the AI classifies them automatically
3. Act on positive replies (prepare proposal, schedule call, etc.)
4. Go to `/outreach/followups` to check pending follow-up tasks
5. After 2+ days with no reply → click **Generate Due Follow-ups** on `/outreach`
6. Review and approve the follow-up drafts → send

---

## 📊 Lead Scoring System

### How Leads Are Scored (0–100)

| Factor | Weight | Details |
|--------|--------|---------|
| **USD Country Score** | 60% | US=100, UK=95, Canada=92, AU=90, UAE=88, SG=87, DE=85... |
| **Niche Score** | 30% | Dental=93, Hotel=90, Salon=85, Coach=85, Restaurant=80... |
| **Contactability** | 10% | Email=30pts, WhatsApp=25pts, Instagram=20pts, Phone=15pts |
| **Urgency** | Bonus | +12pts per detected problem, +25pts if no website |

### Lead Classification

| Score | Label | Action |
|-------|-------|--------|
| 85–100 | 🔥 Hot USD Lead | Contact within 24 hours |
| 70–84 | ✅ Good USD Lead | Contact within 48 hours |
| 50–69 | ⚡ Medium Lead | Add to follow-up list |
| Below 50 | 🔵 Low Priority | Skip unless easy to reach |

---

## 💬 Message Strategy

### What the AI Generates for Each Lead

1. **Instagram DM** — Under 80 words, casual, asks permission
2. **Email** — Formal, mentions specific problem, includes price range
3. **WhatsApp** — Very short, conversational
4. **LinkedIn** — Professional tone, B2B friendly
5. **Follow-up Day 1** — Gentle reminder
6. **Follow-up Day 3** — Shares demo offer
7. **Follow-up Day 7** — Final message, low pressure

### Rules (Important!)
- ✅ Always personalize before sending
- ✅ Add one specific detail you noticed
- ✅ Ask for permission to share a demo
- ❌ Never send copy-paste to multiple leads
- ❌ Never promise results or guarantees
- ❌ Never send automated DMs

---

## 💰 Revenue Calculator

With the built-in calculator at `/reports`:

| Avg Project | Close Rate | Daily Leads | Monthly Revenue |
|-------------|------------|-------------|-----------------|
| $300 | 2% | 50 | ~$900 |
| $400 | 3% | 50 | ~$1,800 |
| $500 | 3% | 100 | ~$4,500 |
| $700 | 4% | 100 | ~$8,400 |

---

## 📦 Service Packages

### Starter — $149
- 1-page business website
- Contact form
- Mobile responsive
- WhatsApp/contact button
- Delivery: 2–3 days

### Growth — $399
- 5-page website
- Booking/contact system
- Service pages
- Basic SEO
- Delivery: 5–7 days

### Premium Automation — $799+
- Website
- Admin dashboard
- Booking/order system
- Automation workflow
- Reports
- Delivery: 10–14 days

---

## 🔧 Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Database ORM | Prisma |
| Database (local) | SQLite |
| Database (production) | PostgreSQL (same schema) |
| AI Layer | Rule-based (Claude/OpenAI-compatible) |
| Charts | Recharts |

---

## 📁 Project Structure

```
usd-client-hunter-ai/
├── app/
│   ├── api/
│   │   ├── leads/              # CRUD, import, analyze, export
│   │   ├── reports/daily/      # Daily report generator
│   │   └── stats/              # Dashboard statistics
│   ├── dashboard/              # Main dashboard
│   ├── leads/                  # Lead list + detail view
│   ├── import/                 # Import forms
│   ├── analyze/                # Analysis runner
│   ├── opportunities/          # Hot leads view
│   ├── messages/               # Message drafts
│   ├── pipeline/               # Kanban board
│   ├── proposals/              # Proposal drafts
│   ├── reports/                # Daily reports
│   └── settings/               # Configuration
├── components/
│   └── ui/                     # Sidebar, ThemeProvider
├── lib/
│   ├── scoring/usd-scorer.ts   # Lead scoring engine
│   ├── ai/message-generator.ts # Message + proposal generator
│   ├── reports/daily-report.ts # Report markdown generator
│   └── utils/                  # Prisma client, constants
├── prisma/
│   └── schema.prisma           # Full database schema
├── scripts/
│   └── seed.ts                 # Demo data seeder
└── data/
    └── sample-leads.csv        # Sample import file
```

---

## 🔌 Upgrading to Real AI

Currently using smart rule-based scoring. To use Claude or GPT-4:

1. Add to `.env`:
```
ANTHROPIC_API_KEY=sk-ant-your-key-here
# or
OPENAI_API_KEY=sk-your-key-here
```

2. Update `lib/ai/message-generator.ts` to call the API:
```typescript
// Replace the rule-based generation with:
const response = await fetch('https://api.anthropic.com/v1/messages', {
  headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, ... },
  body: JSON.stringify({ model: 'claude-sonnet-4-6', messages: [...] })
});
```

---

## 🚀 Deploy to Production

### Option 1: Vercel + Supabase (Recommended)

1. Push to GitHub
2. Connect to Vercel
3. Create Supabase project → get PostgreSQL URL
4. Update `.env`: `DATABASE_URL="postgresql://..."`
5. Run `npx prisma migrate deploy`
6. Deploy!

### Option 2: Railway
1. Connect GitHub repo to Railway
2. Add PostgreSQL service
3. Set `DATABASE_URL` env variable
4. Deploy

---

## 🎯 Target Markets Quick Reference

### Best USD Countries (in order)
1. 🇺🇸 United States — Highest pay, most leads
2. 🇬🇧 United Kingdom — Very good, lots of SMBs
3. 🇨🇦 Canada — Similar to US, excellent USD
4. 🇦🇺 Australia — Great pay, AUD ≈ USD for small projects
5. 🇦🇪 UAE/Dubai — Premium rates, Arabic/English businesses
6. 🇸🇬 Singapore — Tech-forward, pays well
7. 🇳🇴 Norway, 🇸🇪 Sweden, 🇨🇭 Switzerland — High rates, lower volume

### Best Niches
1. 🦷 Dental Clinics (score: 93) — No-brainer appointment booking
2. 🏨 Hotels (score: 90) — Direct booking = no OTA fees
3. ⚖️ Lawyers (score: 90) — Need lead gen websites
4. 💇 Salons/Spas (score: 85–87) — Booking automation
5. 🏃 Coaches/Consultants (score: 85–87) — Landing pages
6. 🏠 Real Estate (score: 88) — Listing websites
7. 🏋️ Gyms/Fitness (score: 80–82) — Membership pages
8. 🍽️ Restaurants (score: 75–80) — QR menus + ordering

---

## 📬 Phase 5 — Reply Tracking (Gmail Thread Polling)

Phase 5 adds safe, manual reply tracking from your Gmail threads.

### Safe Workflow (no spam, no auto-send)
```
1. Send email (Phase 4) → gmailThreadId stored
2. Open /outreach/replies
3. Click "Check for New Replies" → polls ONLY known threads
4. Replies appear with auto-classification
5. Review each reply, adjust classification if needed
6. For interested replies → click "Create Follow-up Draft"
7. Go to /outreach/drafts → review follow-up → Approve → Send
```

### Reply Classifications
| Classification | Meaning | Auto-action |
|---|---|---|
| ✅ INTERESTED | They want to proceed | Show "Create Follow-up Draft" button |
| ❓ ASKED_QUESTION | They asked something | Show "Create Follow-up Draft" button |
| 🚫 NOT_INTERESTED | Polite decline | Block follow-up; update lead status |
| ⛔ DO_NOT_CONTACT | Opt-out / angry | Instantly set lead.doNotContact = true |
| 🤖 AUTO_REPLY | Out-of-office | No auto-action; user decides |
| ❓ UNKNOWN | Unclear | Manual review required |

### Safety Rules (enforced in code)
- ✅ **Thread-only polling** — never scans full inbox
- ✅ **No auto-send** — all follow-ups created as pending drafts only
- ✅ **DO_NOT_CONTACT gate** — blocks generation even if user tries
- ✅ **De-dup** — gmailMessageId checked before storing
- ✅ **Manual approval required** before any email can be sent
- ✅ **Unsubscribe text** included in all follow-up templates

### New API Routes (Phase 5)
```
POST /api/outreach/replies/poll              — check known threads for new replies
POST /api/outreach/replies/[id]/classify     — classify or re-classify a reply
POST /api/outreach/replies/[id]/follow-up-draft  — create follow-up draft (pending)
POST /api/outreach/leads/[id]/do-not-contact — mark lead as DNC
DELETE /api/outreach/leads/[id]/do-not-contact — remove DNC flag
```

### New Files (Phase 5)
```
lib/gmail/replies.ts                    — Gmail thread-only reply poller
lib/outreach/reply-classifier.ts       — Rule-based classifier (6 categories)
lib/outreach/follow-up-generator.ts    — Draft-only follow-up generator
components/replies-workspace.tsx        — Replies UI component
scripts/test-reply-polling.ts           — 25 classifier unit tests
scripts/test-follow-up-safety.ts        — 14 safety gate tests
```

### Run Safety Tests
```bash
npm run reply:safety:test
# Expected: 39 passed, 0 failed
```

### Environment Variables (Phase 5)
```env
GMAIL_CLIENT_ID=your_google_oauth_client_id
GMAIL_CLIENT_SECRET=your_google_oauth_client_secret
GMAIL_REDIRECT_URI=http://localhost:3000/api/auth/gmail/callback
```
Set `gmailRefreshToken` in OutreachSettings (via /outreach/settings) after OAuth.

---

## 📞 Support & Customization

This system is built to be extended. You can:
- Add Google Maps API integration in the scraper
- Add Instagram API for automated lead discovery
- Add Upwork API for job monitoring
- Add Playwright for website quality checking

---

*Built for freelance developers targeting $100–$2000+ USD projects.*
*Daily goal: 100 leads → 20-30 analyzed → 3 serious USD opportunities.*
*Phase 5: Reply tracking → Follow-up drafts → Manual approval → Send.*
