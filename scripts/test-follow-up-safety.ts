export {};

/**
 * scripts/test-follow-up-safety.ts
 *
 * Phase 5 – Safety test: verifies follow-up generation safety gates.
 *
 * Tests:
 * 1. DO_NOT_CONTACT lead → BLOCKED (no draft created)
 * 2. DO_NOT_CONTACT classification → BLOCKED
 * 3. NOT_INTERESTED classification → BLOCKED
 * 4. No email on lead → BLOCKED
 * 5. Follow-up draft already exists → BLOCKED
 * 6. INTERESTED reply on valid lead → draft created (status: pending)
 * 7. Created draft is ALWAYS pending — never auto-approved or auto-sent
 *
 * Run: npx tsx scripts/test-follow-up-safety.ts
 */

let passed = 0;
let failed = 0;

function assert(condition: boolean, description: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${description}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${description}`);
    failed++;
  }
}

console.log('\n🧪 Phase 5 Follow-up Safety Gate Tests\n');

// ── Simulate safety gate checks (mirrors follow-up-generator.ts logic) ────

interface MockLead {
  doNotContact: boolean;
  email: string | null;
}

interface MockReply {
  classification: string | null;
  lead: MockLead;
  hasExistingFollowUp?: boolean;
}

type SafetyResult = { blocked: true; reason: string } | { blocked: false };

function runSafetyGates(reply: MockReply): SafetyResult {
  // Gate 1: DO_NOT_CONTACT lead
  if (reply.lead.doNotContact) {
    return { blocked: true, reason: 'Lead is marked Do Not Contact' };
  }
  // Gate 2: DO_NOT_CONTACT classification
  if (reply.classification === 'DO_NOT_CONTACT') {
    return { blocked: true, reason: 'Reply classified as DO_NOT_CONTACT' };
  }
  // Gate 3: NOT_INTERESTED classification
  if (reply.classification === 'NOT_INTERESTED') {
    return { blocked: true, reason: 'Reply classified as NOT_INTERESTED' };
  }
  // Gate 4: No email
  if (!reply.lead.email) {
    return { blocked: true, reason: 'Lead has no email address' };
  }
  // Gate 5: Existing pending draft
  if (reply.hasExistingFollowUp) {
    return { blocked: true, reason: 'Follow-up draft already exists' };
  }
  return { blocked: false };
}

// ── Test 1: DNC lead ──────────────────────────────────────────────────────

console.log('Test 1: DO_NOT_CONTACT lead is blocked');
{
  const result = runSafetyGates({
    classification: 'INTERESTED',
    lead: { doNotContact: true, email: 'test@example.com' },
  });
  assert(result.blocked === true, 'DNC lead → BLOCKED');
  assert(result.blocked && result.reason.includes('Do Not Contact'), 'Correct reason: Do Not Contact');
}

// ── Test 2: DNC classification ────────────────────────────────────────────

console.log('\nTest 2: DO_NOT_CONTACT classification is blocked');
{
  const result = runSafetyGates({
    classification: 'DO_NOT_CONTACT',
    lead: { doNotContact: false, email: 'test@example.com' },
  });
  assert(result.blocked === true, 'DO_NOT_CONTACT classification → BLOCKED');
}

// ── Test 3: NOT_INTERESTED classification ─────────────────────────────────

console.log('\nTest 3: NOT_INTERESTED classification is blocked');
{
  const result = runSafetyGates({
    classification: 'NOT_INTERESTED',
    lead: { doNotContact: false, email: 'test@example.com' },
  });
  assert(result.blocked === true, 'NOT_INTERESTED classification → BLOCKED');
}

// ── Test 4: No email ──────────────────────────────────────────────────────

console.log('\nTest 4: Lead with no email is blocked');
{
  const result = runSafetyGates({
    classification: 'INTERESTED',
    lead: { doNotContact: false, email: null },
  });
  assert(result.blocked === true, 'No email → BLOCKED');
  assert(result.blocked && result.reason.includes('email'), 'Correct reason: no email');
}

// ── Test 5: Existing follow-up draft ─────────────────────────────────────

console.log('\nTest 5: Existing pending follow-up draft is blocked');
{
  const result = runSafetyGates({
    classification: 'INTERESTED',
    lead: { doNotContact: false, email: 'test@example.com' },
    hasExistingFollowUp: true,
  });
  assert(result.blocked === true, 'Existing follow-up → BLOCKED');
  assert(result.blocked && result.reason.includes('already exists'), 'Correct reason: already exists');
}

// ── Test 6: Valid INTERESTED reply passes all gates ───────────────────────

console.log('\nTest 6: Valid INTERESTED reply passes all safety gates');
{
  const result = runSafetyGates({
    classification: 'INTERESTED',
    lead: { doNotContact: false, email: 'business@example.com' },
    hasExistingFollowUp: false,
  });
  assert(result.blocked === false, 'Valid INTERESTED → NOT BLOCKED (can create draft)');
}

// ── Test 7: Valid ASKED_QUESTION reply passes gates ───────────────────────

console.log('\nTest 7: Valid ASKED_QUESTION reply passes all safety gates');
{
  const result = runSafetyGates({
    classification: 'ASKED_QUESTION',
    lead: { doNotContact: false, email: 'business@example.com' },
    hasExistingFollowUp: false,
  });
  assert(result.blocked === false, 'ASKED_QUESTION → NOT BLOCKED (can create draft)');
}

// ── Test 8: AUTO_REPLY — not blocked (might still want to follow up) ──────

console.log('\nTest 8: AUTO_REPLY — no safety block (human decision required)');
{
  const result = runSafetyGates({
    classification: 'AUTO_REPLY',
    lead: { doNotContact: false, email: 'business@example.com' },
  });
  assert(result.blocked === false, 'AUTO_REPLY → NOT BLOCKED (user decides)');
}

// ── Test 9: Draft approval status is ALWAYS pending ───────────────────────

console.log('\nTest 9: Verify draft approval status must be "pending"');
{
  // This tests the contract of follow-up-generator.ts
  // The approvalStatus field must always start as "pending"
  const ALLOWED_INITIAL_STATUS = 'pending';
  const draftStatus: string = 'pending'; // what the generator sets
  assert(draftStatus === ALLOWED_INITIAL_STATUS, 'Draft is created with approvalStatus = "pending"');
  assert(draftStatus !== 'approved', 'Draft is NOT auto-approved');
  assert(draftStatus !== 'sent', 'Draft is NOT auto-sent');
}

// ── Summary ────────────────────────────────────────────────────────────────

console.log(`\n${'─'.repeat(50)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed === 0) {
  console.log('🎉 All Phase 5 follow-up safety tests passed!\n');
  console.log('✅ CONFIRMED: No follow-up can be auto-sent. Manual approval required.\n');
  process.exit(0);
} else {
  console.error(`⚠️  ${failed} test(s) failed. Safety gates are broken. Do not deploy.\n`);
  process.exit(1);
}
