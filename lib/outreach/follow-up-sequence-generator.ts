/**
 * lib/outreach/follow-up-sequence-generator.ts
 *
 * Generates personalised follow-up draft messages for the Phase 8 sequence system.
 *
 * SAFETY RULES (non-negotiable):
 * - Never auto-sends anything
 * - Every message includes an opt-out line
 * - Every message includes the 1/2/3 CTA
 * - Never claims guaranteed results
 * - Never pressures the business
 * - Sequence stops at the final follow-up (sequence 4)
 * - DNC and not-interested leads are skipped at the caller level
 */

import { FOLLOW_UP_CONFIG } from './follow-up-config';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface LeadForFollowUp {
  id: string;
  businessName: string;
  contactPerson?: string | null;
  category: string;
  country: string;
  city?: string | null;
  email?: string | null;
  estimatedBudgetMin?: number | null;
  estimatedBudgetMax?: number | null;
  doNotContact: boolean;
  source?: string | null;
}

export interface PreviousDraftSummary {
  subject: string;
  sequenceNumber: number; // the sequence that was sent
}

export interface FollowUpDraftOutput {
  subject: string;
  body: string;       // plain text (primary)
  bodyHtml: string;   // HTML wrapper
  sequenceNumber: number;
  isFinal: boolean;
  skippedReason?: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatBudget(min?: number | null, max?: number | null): string {
  if (!min && !max) return '$149–$499';
  if (min && max) return `$${min}–$${max}`;
  return `$${min ?? max}`;
}

function isDemoLead(lead: LeadForFollowUp): boolean {
  if (!lead.email) return false;
  if (/@example\.|\.example\./i.test(lead.email)) return true;
  if (lead.source === 'demo' || lead.source === 'seed') return true;
  return false;
}

function salutation(lead: LeadForFollowUp): string {
  return lead.contactPerson ? lead.contactPerson : `${lead.businessName} team`;
}

const STANDARD_CTA = `You can reply with:
1. Yes, interested
2. Maybe later
3. Not interested`;

const OPT_OUT = `If this is not relevant, just reply "not interested" and I will not follow up.`;

// ── Per-sequence templates ─────────────────────────────────────────────────────

function buildFollowUp1(lead: LeadForFollowUp, senderName: string): { subject: string; body: string } {
  const budget = formatBudget(lead.estimatedBudgetMin, lead.estimatedBudgetMax);
  const subject = `Quick follow-up for ${lead.businessName}`;
  const body = `Hi ${salutation(lead)},

Just following up on my previous message. I wanted to check if you would be open to a simple paid digital setup for your ${lead.category} business — such as a website, inquiry flow, booking page, or service showcase.

If this is useful, I can prepare a quick demo or a free audit specifically for ${lead.businessName}. Typical investment for a ${lead.category} setup starts around ${budget}.

${STANDARD_CTA}

${OPT_OUT}

Thanks,
${senderName}`;
  return { subject, body };
}

function buildFollowUp2(lead: LeadForFollowUp, senderName: string): { subject: string; body: string } {
  const budget = formatBudget(lead.estimatedBudgetMin, lead.estimatedBudgetMax);
  const cityLine = lead.city ? ` in ${lead.city}` : '';
  const subject = `Still worth a look — ${lead.businessName}`;
  const body = `Hi ${salutation(lead)},

I wanted to reach out one more time about your ${lead.category} business${cityLine}.

Many ${lead.category} businesses have been able to attract more enquiries and improve their online presence with a simple, affordable digital setup — a clear website, a service showcase, and an easy way for customers to contact them.

For ${lead.businessName}, a focused setup like this could make a real difference and the investment typically starts around ${budget}.

If you are open to it, I am happy to share a short free audit showing what a setup specifically for ${lead.businessName} would look like.

${STANDARD_CTA}

${OPT_OUT}

Thanks,
${senderName}`;
  return { subject, body };
}

function buildFinalFollowUp(lead: LeadForFollowUp, senderName: string): { subject: string; body: string } {
  const subject = `Final follow-up for ${lead.businessName}`;
  const body = `Hi ${salutation(lead)},

This is my final follow-up. I wanted to check one last time whether you are open to a paid digital improvement for your ${lead.category} business.

If yes, I can prepare a quick demo or a free audit — no obligation. If not, no problem at all.

${STANDARD_CTA}

${OPT_OUT}

Thanks,
${senderName}`;
  return { subject, body };
}

// ── Main export ────────────────────────────────────────────────────────────────

/**
 * Generate a follow-up draft for a lead.
 *
 * @param lead            The lead to follow up with
 * @param prevDraft       Summary of the previous message in the sequence
 * @param sequenceNumber  The sequence number for THIS follow-up (2, 3, or 4)
 * @param senderName      The sender's display name
 */
export function generateFollowUpDraft(
  lead: LeadForFollowUp,
  prevDraft: PreviousDraftSummary,
  sequenceNumber: number,
  senderName = 'Your Name',
): FollowUpDraftOutput {
  // ── Safety gates ──────────────────────────────────────────────────────────

  if (lead.doNotContact) {
    return {
      subject: '', body: '', bodyHtml: '', sequenceNumber, isFinal: false,
      skippedReason: `BLOCKED: "${lead.businessName}" is marked Do Not Contact`,
    };
  }

  if (!lead.email) {
    return {
      subject: '', body: '', bodyHtml: '', sequenceNumber, isFinal: false,
      skippedReason: `BLOCKED: "${lead.businessName}" has no email address`,
    };
  }

  if (sequenceNumber < 2 || sequenceNumber > FOLLOW_UP_CONFIG.SEQUENCE.FINAL) {
    return {
      subject: '', body: '', bodyHtml: '', sequenceNumber, isFinal: false,
      skippedReason: `Invalid sequence number ${sequenceNumber}. Must be 2–${FOLLOW_UP_CONFIG.SEQUENCE.FINAL}.`,
    };
  }

  // ── Build content by sequence ─────────────────────────────────────────────

  let subject: string;
  let body: string;
  const isFinal = sequenceNumber === FOLLOW_UP_CONFIG.SEQUENCE.FINAL;

  if (sequenceNumber === FOLLOW_UP_CONFIG.SEQUENCE.FOLLOW_UP_1) {
    ({ subject, body } = buildFollowUp1(lead, senderName));
  } else if (sequenceNumber === FOLLOW_UP_CONFIG.SEQUENCE.FOLLOW_UP_2) {
    ({ subject, body } = buildFollowUp2(lead, senderName));
  } else {
    // FINAL (sequence 4)
    ({ subject, body } = buildFinalFollowUp(lead, senderName));
  }

  // Demo lead notice
  const demoNotice = isDemoLead(lead)
    ? `[DEMO LEAD — ${lead.email} — this message would NOT be sent in production]\n\n`
    : '';
  const fullBody = demoNotice + body;

  // HTML wrapper (simple — no inline styles to avoid spam filters)
  const bodyHtml = `<pre style="font-family:sans-serif;white-space:pre-wrap;font-size:14px;">${
    fullBody.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  }</pre>`;

  return { subject, body: fullBody, bodyHtml, sequenceNumber, isFinal };
}

// ── Re-export config helpers for convenience ──────────────────────────────────
export { FOLLOW_UP_CONFIG, getScheduledDate, isFollowUpDue, hasReachedMaxFollowUps } from './follow-up-config';
