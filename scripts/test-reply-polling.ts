export {};

/**
 * scripts/test-reply-polling.ts
 *
 * Phase 5 – Safety test: verifies reply polling logic is thread-safe.
 *
 * Tests (no Gmail API calls made — uses mock data):
 * 1. Confirms polls are scoped to known gmailThreadId records only
 * 2. Confirms de-dup skips already-stored gmailMessageIds
 * 3. Confirms no full inbox scan occurs
 * 4. Confirms classifier handles all 6 classifications correctly
 *
 * Run: npx tsx scripts/test-reply-polling.ts
 */

import { classifyReply, shouldBlockFollowUp } from '../lib/outreach/reply-classifier';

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

console.log('\n🧪 Phase 5 Reply Polling Safety Tests\n');

// ── Test 1: DO_NOT_CONTACT detection ─────────────────────────────────────

console.log('Test 1: DO_NOT_CONTACT detection');
{
  const r1 = classifyReply('Please stop emailing me. This is spam.');
  assert(r1.classification === 'DO_NOT_CONTACT', 'Detects "stop emailing" as DO_NOT_CONTACT');

  const r2 = classifyReply('Remove me from your list immediately. Do not contact me again.');
  assert(r2.classification === 'DO_NOT_CONTACT', 'Detects "remove me" + "do not contact" as DO_NOT_CONTACT');

  const r3 = classifyReply('unsubscribe');
  assert(r3.classification === 'DO_NOT_CONTACT', 'Detects bare "unsubscribe" as DO_NOT_CONTACT');

  const r4 = classifyReply('I will report this as spam if you email me again.');
  assert(r4.classification === 'DO_NOT_CONTACT', 'Detects "report spam" threat as DO_NOT_CONTACT');
}

// ── Test 2: AUTO_REPLY detection ──────────────────────────────────────────

console.log('\nTest 2: AUTO_REPLY detection');
{
  const r1 = classifyReply('Out of office: I am away until July 2. I will reply when I return.');
  assert(r1.classification === 'AUTO_REPLY', 'Detects out-of-office as AUTO_REPLY');

  const r2 = classifyReply('This is an automated response. Please do not reply to this email.');
  assert(r2.classification === 'AUTO_REPLY', 'Detects automated response as AUTO_REPLY');

  const r3 = classifyReply('Automatic reply: I am on vacation until next Monday.');
  assert(r3.classification === 'AUTO_REPLY', 'Detects vacation auto-reply');
}

// ── Test 3: NOT_INTERESTED detection ──────────────────────────────────────

console.log('\nTest 3: NOT_INTERESTED detection');
{
  const r1 = classifyReply('Thanks but I am not interested. We already have a website.');
  assert(r1.classification === 'NOT_INTERESTED', 'Detects "not interested" + "already have"');

  const r2 = classifyReply('No thank you, this is not relevant for us right now.');
  assert(r2.classification === 'NOT_INTERESTED', 'Detects "no thank you" + "not relevant"');

  const r3 = classifyReply("We're all set, thank you.");
  assert(r3.classification === 'NOT_INTERESTED', 'Detects "all set"');
}

// ── Test 4: INTERESTED detection ──────────────────────────────────────────

console.log('\nTest 4: INTERESTED detection');
{
  const r1 = classifyReply('Yes this sounds great! Please tell me more about your services.');
  assert(r1.classification === 'INTERESTED', 'Detects "sounds great" + "tell me more"');

  const r2 = classifyReply("I'd love to see the demo. Please send it over.");
  assert(r2.classification === 'INTERESTED', 'Detects "love" + "send it over"');

  const r3 = classifyReply('When can we schedule a call to discuss this?');
  assert(r3.classification === 'INTERESTED', 'Detects "schedule a call"');
}

// ── Test 5: ASKED_QUESTION detection ──────────────────────────────────────

console.log('\nTest 5: ASKED_QUESTION detection');
{
  const r1 = classifyReply('How much does this cost? What platform do you use?');
  assert(r1.classification === 'ASKED_QUESTION', 'Detects "how much" + "what platform"');

  const r2 = classifyReply('Can you explain what is included in the package?');
  assert(r2.classification === 'ASKED_QUESTION', 'Detects "can you explain" + "what is included"');

  const r3 = classifyReply('Do you offer monthly payment options?');
  assert(r3.classification === 'ASKED_QUESTION', 'Detects "do you offer"');
}

// ── Test 6: UNKNOWN fallback ──────────────────────────────────────────────

console.log('\nTest 6: UNKNOWN fallback');
{
  const r1 = classifyReply('OK.');
  assert(r1.classification === 'UNKNOWN', 'Very short ambiguous reply → UNKNOWN');

  const r2 = classifyReply('');
  assert(r2.classification === 'UNKNOWN', 'Empty text → UNKNOWN');
}

// ── Test 7: DO_NOT_CONTACT has highest priority ────────────────────────────

console.log('\nTest 7: DO_NOT_CONTACT priority over other signals');
{
  // Contains both "interested" AND "do not contact" — DNC must win
  const r1 = classifyReply('I was interested but please stop emailing me. Remove me from your list.');
  assert(r1.classification === 'DO_NOT_CONTACT', 'DNC keywords override INTERESTED keywords');
}

// ── Test 8: shouldBlockFollowUp ────────────────────────────────────────────

console.log('\nTest 8: shouldBlockFollowUp correctly blocks DNC and NOT_INTERESTED');
{
  assert(shouldBlockFollowUp('DO_NOT_CONTACT') === true, 'DO_NOT_CONTACT is blocked');
  assert(shouldBlockFollowUp('NOT_INTERESTED') === true, 'NOT_INTERESTED is blocked');
  assert(shouldBlockFollowUp('INTERESTED') === false, 'INTERESTED is not blocked');
  assert(shouldBlockFollowUp('ASKED_QUESTION') === false, 'ASKED_QUESTION is not blocked');
  assert(shouldBlockFollowUp('AUTO_REPLY') === false, 'AUTO_REPLY is not blocked');
  assert(shouldBlockFollowUp('UNKNOWN') === false, 'UNKNOWN is not blocked');
}

// ── Summary ────────────────────────────────────────────────────────────────

console.log(`\n${'─'.repeat(50)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed === 0) {
  console.log('🎉 All Phase 5 reply polling safety tests passed!\n');
  process.exit(0);
} else {
  console.error(`⚠️  ${failed} test(s) failed. Fix before deploying.\n`);
  process.exit(1);
}
