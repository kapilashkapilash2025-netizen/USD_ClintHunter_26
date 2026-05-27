export {};

/**
 * scripts/test-lead-assessment.ts
 *
 * Phase 6 — Lead Assessment Logic Tests
 *
 * Tests:
 *   1.  No website → YES need
 *   2.  Poor website quality → YES need
 *   3.  Old design → YES need
 *   4.  Not mobile-friendly → YES need
 *   5.  3+ problems → YES need
 *   6.  Urgency >= 70 → YES need
 *   7.  Missing features → MAYBE need
 *   8.  Good website → NO need
 *   9.  High USD country → HIGH pay
 *  10.  Medium USD country + premium category → HIGH pay
 *  11.  Medium USD country + basic category → MEDIUM pay
 *  12.  usdPotentialScore >= 80 → HIGH pay
 *  13.  Unknown country, low score → LOW pay
 *  14.  Budget range is returned correctly
 *  15.  Custom budget range is preserved
 *  16.  HIGH pay country returns correct reason
 *  17.  US business gets maximum budget indicator
 *  18.  UAE dental → HIGH pay (premium category override)
 *  19.  India restaurant → MEDIUM pay (non-premium)
 *
 * Run: npx tsx scripts/test-lead-assessment.ts
 */

let passed = 0;
let failed = 0;

function assert(condition: boolean, description: string, detail?: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${description}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${description}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

// ── Re-implement scoring logic (mirrors route.ts) ──────────────────────────────

type NeedScore = 'YES' | 'MAYBE' | 'NO';
type PayScore  = 'HIGH' | 'MEDIUM' | 'LOW';

interface NeedInput {
  hasWebsite: boolean;
  websiteQuality: string | null;
  mobileFriendly: boolean | null;
  hasBookingSystem: boolean;
  hasWhatsAppButton: boolean;
  hasContactForm: boolean;
  hasClearCTA: boolean;
  hasOldDesign: boolean;
  urgencyScore: number;
  leadScore: number;
  detectedProblems: string | null;
}

interface PayInput {
  country: string;
  category: string;
  usdPotentialScore: number;
  estimatedBudgetMin: number | null;
  estimatedBudgetMax: number | null;
}

function scoreNeed(lead: NeedInput): { score: NeedScore; reason: string } {
  const problems: string[] = (() => {
    try { return JSON.parse(lead.detectedProblems || '[]'); } catch { return []; }
  })();

  if (!lead.hasWebsite) return { score: 'YES', reason: 'No website at all' };
  if (lead.websiteQuality === 'very_poor' || lead.websiteQuality === 'poor') {
    return { score: 'YES', reason: 'Poor quality website' };
  }
  if (lead.hasOldDesign) return { score: 'YES', reason: 'Outdated website design' };
  if (!lead.mobileFriendly) return { score: 'YES', reason: 'Website not mobile-friendly' };
  if (problems.length >= 3) return { score: 'YES', reason: `${problems.length} problems detected` };
  if (lead.urgencyScore >= 70) return { score: 'YES', reason: 'High urgency score' };
  if (!lead.hasBookingSystem || !lead.hasWhatsAppButton || !lead.hasContactForm || !lead.hasClearCTA) {
    return { score: 'MAYBE', reason: 'Missing key conversion features' };
  }
  if (lead.leadScore >= 60) return { score: 'MAYBE', reason: 'Good lead score, room for improvement' };
  return { score: 'NO', reason: 'Website appears adequate' };
}

function scoreCanPay(lead: PayInput): { score: PayScore; reason: string; budgetRange: string } {
  const HIGH_USD_COUNTRIES = ['usa', 'united states', 'uk', 'united kingdom', 'canada', 'australia',
    'uae', 'dubai', 'singapore', 'norway', 'sweden', 'switzerland', 'germany', 'netherlands',
    'new zealand', 'ireland', 'denmark', 'finland'];
  const MEDIUM_USD_COUNTRIES = ['india', 'malaysia', 'thailand', 'south africa', 'brazil',
    'mexico', 'philippines', 'indonesia', 'turkey', 'saudi arabia', 'qatar', 'kuwait'];

  const countryLower = lead.country.toLowerCase();
  const budgetMin = lead.estimatedBudgetMin || 149;
  const budgetMax = lead.estimatedBudgetMax || 500;
  const budgetRange = `$${budgetMin}–$${budgetMax}`;

  if (lead.usdPotentialScore >= 80)
    return { score: 'HIGH', reason: 'High USD potential score', budgetRange };
  if (HIGH_USD_COUNTRIES.some(c => countryLower.includes(c)))
    return { score: 'HIGH', reason: `${lead.country} — strong USD market`, budgetRange };
  if (MEDIUM_USD_COUNTRIES.some(c => countryLower.includes(c))) {
    const isHighValueCategory = ['dental', 'hotel', 'real estate', 'lawyer', 'medical', 'clinic'].some(
      c => lead.category.toLowerCase().includes(c)
    );
    return {
      score: isHighValueCategory ? 'HIGH' : 'MEDIUM',
      reason: `${lead.country} — ${isHighValueCategory ? 'premium category' : 'medium USD market'}`,
      budgetRange,
    };
  }
  if (lead.usdPotentialScore >= 50)
    return { score: 'MEDIUM', reason: 'Moderate USD potential', budgetRange };
  return { score: 'LOW', reason: 'Lower USD market potential', budgetRange };
}

// ── Default lead fixture ───────────────────────────────────────────────────────

const BASE_NEED: NeedInput = {
  hasWebsite: true,
  websiteQuality: 'good',
  mobileFriendly: true,
  hasBookingSystem: true,
  hasWhatsAppButton: true,
  hasContactForm: true,
  hasClearCTA: true,
  hasOldDesign: false,
  urgencyScore: 30,
  leadScore: 50,
  detectedProblems: '[]',
};

const BASE_PAY: PayInput = {
  country: 'Unknown',
  category: 'Restaurant',
  usdPotentialScore: 20,
  estimatedBudgetMin: null,
  estimatedBudgetMax: null,
};

// ── Tests ──────────────────────────────────────────────────────────────────────

console.log('\n🧪 Phase 6 — Lead Assessment Logic Tests\n');

// ── Need score tests ───────────────────────────────────────────────────────────

console.log('── Need Score ──────────────────────────────────────────');

console.log('\nTest 1: No website → YES');
{
  const r = scoreNeed({ ...BASE_NEED, hasWebsite: false });
  assert(r.score === 'YES', 'No website → YES', r.reason);
  assert(r.reason.includes('No website'), 'Correct reason', r.reason);
}

console.log('\nTest 2: Poor website quality → YES');
{
  const r = scoreNeed({ ...BASE_NEED, websiteQuality: 'poor' });
  assert(r.score === 'YES', 'Poor quality → YES', r.reason);
}

console.log('\nTest 3: Very poor website quality → YES');
{
  const r = scoreNeed({ ...BASE_NEED, websiteQuality: 'very_poor' });
  assert(r.score === 'YES', 'Very poor quality → YES');
}

console.log('\nTest 4: Old design → YES');
{
  const r = scoreNeed({ ...BASE_NEED, hasOldDesign: true });
  assert(r.score === 'YES', 'Old design → YES', r.reason);
}

console.log('\nTest 5: Not mobile-friendly → YES');
{
  const r = scoreNeed({ ...BASE_NEED, mobileFriendly: false });
  assert(r.score === 'YES', 'Not mobile-friendly → YES', r.reason);
}

console.log('\nTest 6: 3 or more problems → YES');
{
  const r = scoreNeed({ ...BASE_NEED, detectedProblems: '["no CTA","slow load","missing SSL"]' });
  assert(r.score === 'YES', '3 problems → YES', r.reason);
  assert(r.reason.includes('3 problems'), 'Reason mentions count');
}

console.log('\nTest 7: urgencyScore >= 70 → YES');
{
  const r = scoreNeed({ ...BASE_NEED, urgencyScore: 75 });
  assert(r.score === 'YES', 'High urgency → YES', r.reason);
}

console.log('\nTest 8: Missing booking system → MAYBE');
{
  const r = scoreNeed({ ...BASE_NEED, hasBookingSystem: false });
  assert(r.score === 'MAYBE', 'Missing booking → MAYBE');
}

console.log('\nTest 9: Missing WhatsApp button → MAYBE');
{
  const r = scoreNeed({ ...BASE_NEED, hasWhatsAppButton: false });
  assert(r.score === 'MAYBE', 'No WhatsApp → MAYBE');
}

console.log('\nTest 10: Good website, all features → NO');
{
  const r = scoreNeed(BASE_NEED);
  assert(r.score === 'NO', 'Good website → NO', r.reason);
}

// ── Pay score tests ────────────────────────────────────────────────────────────

console.log('\n── Pay Score ───────────────────────────────────────────');

console.log('\nTest 11: USA → HIGH pay');
{
  const r = scoreCanPay({ ...BASE_PAY, country: 'United States' });
  assert(r.score === 'HIGH', 'USA → HIGH', r.reason);
  assert(r.reason.includes('United States'), 'Reason mentions country');
}

console.log('\nTest 12: UK → HIGH pay');
{
  const r = scoreCanPay({ ...BASE_PAY, country: 'UK' });
  assert(r.score === 'HIGH', 'UK → HIGH');
}

console.log('\nTest 13: UAE → HIGH pay');
{
  const r = scoreCanPay({ ...BASE_PAY, country: 'UAE' });
  assert(r.score === 'HIGH', 'UAE → HIGH');
}

console.log('\nTest 14: India (restaurant) → MEDIUM pay');
{
  const r = scoreCanPay({ ...BASE_PAY, country: 'India', category: 'Restaurant' });
  assert(r.score === 'MEDIUM', 'India restaurant → MEDIUM');
}

console.log('\nTest 15: India (dental) → HIGH pay (premium category)');
{
  const r = scoreCanPay({ ...BASE_PAY, country: 'India', category: 'Dental Clinic' });
  assert(r.score === 'HIGH', 'India dental → HIGH (premium category override)');
  assert(r.reason.includes('premium category'), 'Reason mentions premium category');
}

console.log('\nTest 16: usdPotentialScore >= 80 → HIGH regardless of country');
{
  const r = scoreCanPay({ ...BASE_PAY, country: 'Unknown Country', usdPotentialScore: 85 });
  assert(r.score === 'HIGH', 'High USD score → HIGH');
  assert(r.reason.includes('USD potential'), 'Reason mentions USD potential score');
}

console.log('\nTest 17: usdPotentialScore >= 50 → MEDIUM');
{
  const r = scoreCanPay({ ...BASE_PAY, country: 'Unknown Country', usdPotentialScore: 55 });
  assert(r.score === 'MEDIUM', 'Moderate USD score → MEDIUM');
}

console.log('\nTest 18: Unknown country, low score → LOW');
{
  const r = scoreCanPay({ ...BASE_PAY, country: 'Unknown Country', usdPotentialScore: 10 });
  assert(r.score === 'LOW', 'Low everything → LOW');
}

console.log('\nTest 19: Budget range uses defaults when null');
{
  const r = scoreCanPay({ ...BASE_PAY, country: 'USA', estimatedBudgetMin: null, estimatedBudgetMax: null });
  assert(r.budgetRange === '$149–$500', `Default budget range is $149–$500 (got: ${r.budgetRange})`);
}

console.log('\nTest 20: Budget range uses actual values when set');
{
  const r = scoreCanPay({ ...BASE_PAY, country: 'USA', estimatedBudgetMin: 300, estimatedBudgetMax: 1200 });
  assert(r.budgetRange === '$300–$1200', `Custom budget range preserved (got: ${r.budgetRange})`);
}

// ── Summary ────────────────────────────────────────────────────────────────────

console.log(`\n${'─'.repeat(55)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed === 0) {
  console.log('🎉 All lead assessment tests passed!\n');
  process.exit(0);
} else {
  console.error(`⚠️  ${failed} test(s) failed.\n`);
  process.exit(1);
}
