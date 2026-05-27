/**
 * lib/outreach/reply-classifier.ts
 *
 * Phase 5 – Rule-based reply classifier.
 *
 * Classifications:
 *   INTERESTED      – they want to learn more / proceed
 *   ASKED_QUESTION  – they asked a specific question
 *   NOT_INTERESTED  – politely declined
 *   DO_NOT_CONTACT  – strong opt-out, spam complaint, angry reply
 *   AUTO_REPLY      – out-of-office / automated response
 *   UNKNOWN         – could not determine
 *
 * All classification is done locally with keyword rules — no external AI call.
 */

export type ReplyClassification =
  | 'INTERESTED'
  | 'ASKED_QUESTION'
  | 'NOT_INTERESTED'
  | 'DO_NOT_CONTACT'
  | 'AUTO_REPLY'
  | 'UNKNOWN';

export interface ClassificationResult {
  classification: ReplyClassification;
  confidence: number;   // 0-100
  matchedKeywords: string[];
  reasoning: string;
}

// ── Keyword rule sets ──────────────────────────────────────────────────────

const DO_NOT_CONTACT_KEYWORDS = [
  'stop emailing', 'stop contacting', 'do not contact', 'dont contact',
  'don\'t contact', 'remove me', 'unsubscribe', 'opt out', 'opt-out',
  'block you', 'report spam', 'spam', 'harassment', 'legal action',
  'cease and desist', 'never email', 'never contact', 'not interested and stop',
  'please stop', 'stop messaging',
];

const NOT_INTERESTED_KEYWORDS = [
  'not interested', 'no thank you', 'no thanks', 'not right now',
  'not at this time', 'not needed', 'already have', 'have a website',
  'have someone', 'not looking', 'not in a position', 'cannot afford',
  'too expensive', 'no need', 'we\'re all set', 'fully covered',
  'don\'t need', 'don\'t require', 'not relevant', 'not applicable',
  'pass on this', 'decline',
];

const AUTO_REPLY_KEYWORDS = [
  'out of office', 'out of the office', 'automatic reply', 'auto-reply',
  'auto reply', 'automated response', 'i am away', 'i\'m away',
  'on vacation', 'on leave', 'will be back', 'will return',
  'this is an automated', 'do not reply to this email',
  'noreply', 'no-reply', 'mailer-daemon',
];

const INTERESTED_KEYWORDS = [
  'interested', 'tell me more', 'sounds good', 'sounds great', 'love to',
  'would like', 'please send', 'yes please', 'let\'s do it', 'let\'s proceed',
  'go ahead', 'please proceed', 'looks good', 'awesome', 'great idea',
  'would love', 'can you send', 'please share', 'send me', 'i\'d like',
  'i would like', 'can we talk', 'schedule a call', 'set up a call',
  'when can we', 'let me know more', 'more information', 'demo please',
  'send demo', 'see the demo',
];

const ASKED_QUESTION_KEYWORDS = [
  'how much', 'what is the price', 'how long', 'how many', 'what does',
  'can you', 'do you', 'is it possible', 'would you', 'could you',
  'what kind', 'which platform', 'what technology', 'how does it work',
  'what is included', 'what\'s included', 'payment terms', 'how do i',
  'do you offer', 'is there', 'what about', 'tell me about',
  'more details', 'more info', 'explain',
  '?', // ends with question mark
];

// ── Main classifier ────────────────────────────────────────────────────────

export function classifyReply(replyText: string): ClassificationResult {
  if (!replyText || replyText.trim().length === 0) {
    return {
      classification: 'UNKNOWN',
      confidence: 0,
      matchedKeywords: [],
      reasoning: 'Empty reply text',
    };
  }

  const lower = replyText.toLowerCase().trim();

  // 1. DO_NOT_CONTACT — highest priority, check first
  const dncMatches = findMatches(lower, DO_NOT_CONTACT_KEYWORDS);
  if (dncMatches.length > 0) {
    return {
      classification: 'DO_NOT_CONTACT',
      confidence: 95,
      matchedKeywords: dncMatches,
      reasoning: `Strong opt-out signals detected: ${dncMatches.join(', ')}`,
    };
  }

  // 2. AUTO_REPLY
  const autoMatches = findMatches(lower, AUTO_REPLY_KEYWORDS);
  if (autoMatches.length > 0) {
    return {
      classification: 'AUTO_REPLY',
      confidence: 90,
      matchedKeywords: autoMatches,
      reasoning: `Automated/out-of-office reply detected: ${autoMatches.join(', ')}`,
    };
  }

  // 3. NOT_INTERESTED
  const notIntMatches = findMatches(lower, NOT_INTERESTED_KEYWORDS);
  if (notIntMatches.length >= 1) {
    return {
      classification: 'NOT_INTERESTED',
      confidence: Math.min(70 + notIntMatches.length * 10, 90),
      matchedKeywords: notIntMatches,
      reasoning: `Decline signals: ${notIntMatches.join(', ')}`,
    };
  }

  // 4. INTERESTED — check before ASKED_QUESTION so "yes, tell me more, how much?" → INTERESTED
  const intMatches = findMatches(lower, INTERESTED_KEYWORDS);
  const qMatches = findMatches(lower, ASKED_QUESTION_KEYWORDS);

  if (intMatches.length > 0 && intMatches.length >= qMatches.length) {
    return {
      classification: 'INTERESTED',
      confidence: Math.min(65 + intMatches.length * 10, 95),
      matchedKeywords: intMatches,
      reasoning: `Interest signals: ${intMatches.join(', ')}`,
    };
  }

  // 5. ASKED_QUESTION
  if (qMatches.length > 0) {
    // If the reply ends with '?' it's likely a question even without other keywords
    const endsWithQuestion = lower.trimEnd().endsWith('?');
    const confidence = endsWithQuestion ? Math.min(60 + qMatches.length * 8, 85) : Math.min(55 + qMatches.length * 8, 80);
    return {
      classification: 'ASKED_QUESTION',
      confidence,
      matchedKeywords: qMatches.filter((k) => k !== '?'),
      reasoning: `Question signals: ${qMatches.join(', ')}`,
    };
  }

  // 6. If reply exists but no patterns matched — UNKNOWN
  return {
    classification: 'UNKNOWN',
    confidence: 30,
    matchedKeywords: [],
    reasoning: 'No clear pattern matched. Manual review required.',
  };
}

// ── Helpers ────────────────────────────────────────────────────────────────

function findMatches(text: string, keywords: string[]): string[] {
  return keywords.filter((kw) => text.includes(kw));
}

/**
 * Returns true if this classification means we should NOT follow up.
 */
export function shouldBlockFollowUp(classification: ReplyClassification): boolean {
  return classification === 'DO_NOT_CONTACT' || classification === 'NOT_INTERESTED';
}

/**
 * Human-readable label for a classification.
 */
export function classificationLabel(c: ReplyClassification): string {
  const labels: Record<ReplyClassification, string> = {
    INTERESTED: '✅ Interested',
    ASKED_QUESTION: '❓ Asked a Question',
    NOT_INTERESTED: '🚫 Not Interested',
    DO_NOT_CONTACT: '⛔ Do Not Contact',
    AUTO_REPLY: '🤖 Auto Reply',
    UNKNOWN: '❓ Unknown',
  };
  return labels[c] ?? c;
}

/**
 * Color class for a classification (Tailwind).
 */
export function classificationColor(c: ReplyClassification): string {
  const colors: Record<ReplyClassification, string> = {
    INTERESTED: 'text-green-600 bg-green-50 border-green-200',
    ASKED_QUESTION: 'text-blue-600 bg-blue-50 border-blue-200',
    NOT_INTERESTED: 'text-gray-500 bg-gray-50 border-gray-200',
    DO_NOT_CONTACT: 'text-red-600 bg-red-50 border-red-200',
    AUTO_REPLY: 'text-yellow-600 bg-yellow-50 border-yellow-200',
    UNKNOWN: 'text-purple-600 bg-purple-50 border-purple-200',
  };
  return colors[c] ?? '';
}
