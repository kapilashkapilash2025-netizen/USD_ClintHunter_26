/**
 * lib/outreach/follow-up-config.ts
 *
 * Central safety configuration for the follow-up sequence system.
 *
 * CRITICAL SAFETY RULES (hardcoded defaults, non-negotiable):
 * - AUTO_SEND_ENABLED = false  → system NEVER sends emails automatically
 * - All follow-ups require manual approval before any action is taken
 * - Sequence stops automatically after MAX_FOLLOW_UPS
 * - DNC leads are never contacted again
 */

export const FOLLOW_UP_CONFIG = {
  /**
   * Days after the previous message before each follow-up is due.
   * Index 0 = follow-up 1 (sequence 2): due 3 days after initial
   * Index 1 = follow-up 2 (sequence 3): due 7 days after initial
   * Index 2 = final follow-up (sequence 4): due 14 days after initial
   */
  FOLLOW_UP_SCHEDULE_DAYS: [3, 7, 14] as const,

  /**
   * Maximum number of follow-up messages per lead (not counting the initial outreach).
   * Sequence runs: initial (1) → follow-up 1 (2) → follow-up 2 (3) → final (4)
   * So MAX_FOLLOW_UPS = 3 means sequences 2, 3, 4 are the maximum.
   */
  MAX_FOLLOW_UPS: 3,

  /**
   * MUST remain false. System never auto-sends under any circumstances.
   * All drafts require explicit human approval + manual "mark as sent" action.
   */
  AUTO_SEND_ENABLED: false as const,

  /**
   * How many days to wait before following up after a "maybe later" reply.
   */
  MAYBE_LATER_FOLLOW_UP_DAYS: 30,

  /**
   * Sequence numbers for each follow-up tier.
   */
  SEQUENCE: {
    INITIAL: 1,
    FOLLOW_UP_1: 2,
    FOLLOW_UP_2: 3,
    FINAL: 4,
  },
} as const;

/** Returns the scheduled date for a follow-up given when the initial email was sent. */
export function getScheduledDate(sentAt: Date, followUpIndex: number): Date {
  const days = FOLLOW_UP_CONFIG.FOLLOW_UP_SCHEDULE_DAYS[followUpIndex];
  if (days === undefined) throw new Error(`No schedule defined for follow-up index ${followUpIndex}`);
  const d = new Date(sentAt);
  d.setDate(d.getDate() + days);
  return d;
}

/** Returns true if a follow-up is now due (scheduledFor ≤ now). */
export function isFollowUpDue(scheduledFor: Date): boolean {
  return new Date() >= scheduledFor;
}

/** Returns the sequence number for a given follow-up count (1-based: 1st follow-up = sequence 2). */
export function followUpCountToSequence(followUpCount: number): number {
  return followUpCount + 1; // count=1 → sequence=2
}

/** True if the lead has reached the maximum follow-up count. */
export function hasReachedMaxFollowUps(followUpCount: number): boolean {
  return followUpCount >= FOLLOW_UP_CONFIG.MAX_FOLLOW_UPS;
}
