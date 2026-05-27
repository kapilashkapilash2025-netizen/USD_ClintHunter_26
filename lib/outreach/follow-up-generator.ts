/**
 * lib/outreach/follow-up-generator.ts
 *
 * Phase 5 – Draft-only follow-up email generator.
 *
 * SAFETY RULES (enforced here, non-negotiable):
 * 1. NEVER auto-send. Always creates EmailDraft with approvalStatus = "pending".
 * 2. NEVER generate follow-up for DO_NOT_CONTACT leads.
 * 3. NEVER generate follow-up for NOT_INTERESTED replies.
 * 4. De-dup: skip if an unapproved follow-up draft already exists for this lead.
 * 5. Follow-up must reference the reply context (personalised).
 */

import prisma from '@/lib/utils/prisma';

// ── Email templates ────────────────────────────────────────────────────────

const FOLLOW_UP_SUBJECT_TEMPLATE = `Re: Quick website + SEO improvement idea for {{businessName}}`;

const FOLLOW_UP_BODY_TEMPLATE = `Hi {{ownerNameOrBusinessName}},

Thank you for your reply.

Based on your message, I can prepare a simple demo plan for {{businessName}} showing how a fast website, SEO setup, and WhatsApp lead flow can help bring more enquiries.

The demo can include:
- Homepage structure
- Service section
- Contact/WhatsApp flow
- Google-friendly SEO setup
- Simple lead tracking idea

Would you like me to prepare a short demo outline?

Best regards,
Kapilash
Kapi Growth AI
WhatsApp: +94 XX XXX XXXX

---
If this is not relevant, please reply 'not interested' and I won't follow up.
Reply 'unsubscribe' to be removed from my list.`;

// ── Types ──────────────────────────────────────────────────────────────────

export interface GenerateFollowUpResult {
  success: boolean;
  draftId?: string;
  skippedReason?: string;
}

// ── Main generator ─────────────────────────────────────────────────────────

/**
 * Generates a follow-up email DRAFT (never sends it).
 * Returns the new EmailDraft id, or a skip reason.
 *
 * @param replyId   OutreachReply id that triggered the follow-up
 */
export async function generateFollowUpDraft(
  replyId: string,
): Promise<GenerateFollowUpResult> {
  // 1. Load the reply with its lead and original draft
  const reply = await prisma.outreachReply.findUnique({
    where: { id: replyId },
    include: {
      lead: true,
      outreachDraft: true,
    },
  });

  if (!reply) {
    return { success: false, skippedReason: 'Reply not found' };
  }

  const { lead } = reply;

  // ── SAFETY GATE 1: DO_NOT_CONTACT ─────────────────────────────────────
  if (lead.doNotContact) {
    return {
      success: false,
      skippedReason: `BLOCKED: Lead "${lead.businessName}" is marked Do Not Contact`,
    };
  }

  // ── SAFETY GATE 2: classification-based block ──────────────────────────
  const blockedClassifications = ['DO_NOT_CONTACT', 'NOT_INTERESTED'];
  if (reply.classification && blockedClassifications.includes(reply.classification)) {
    return {
      success: false,
      skippedReason: `BLOCKED: Reply classified as ${reply.classification}. No follow-up will be generated.`,
    };
  }

  // ── SAFETY GATE 3: de-dup — already have a pending follow-up draft? ────
  const existingFollowUp = await prisma.emailDraft.findFirst({
    where: {
      leadId: lead.id,
      isFollowUp: true,
      approvalStatus: { in: ['pending', 'approved'] },
    },
    select: { id: true },
  });
  if (existingFollowUp) {
    return {
      success: false,
      skippedReason: `Skipped: A follow-up draft already exists (id: ${existingFollowUp.id}). Review that first.`,
    };
  }

  // ── SAFETY GATE 4: lead must have an email ────────────────────────────
  if (!lead.email) {
    return {
      success: false,
      skippedReason: 'Skipped: Lead has no email address.',
    };
  }

  // 2. Personalise the template
  const ownerName = lead.contactPerson || lead.businessName;
  const subject = FOLLOW_UP_SUBJECT_TEMPLATE.replace('{{businessName}}', lead.businessName);
  const body = FOLLOW_UP_BODY_TEMPLATE
    .replace(/\{\{businessName\}\}/g, lead.businessName)
    .replace(/\{\{ownerNameOrBusinessName\}\}/g, ownerName);

  // Determine next sequence number
  const lastDraft = await prisma.emailDraft.findFirst({
    where: { leadId: lead.id },
    orderBy: { sequence: 'desc' },
    select: { sequence: true },
  });
  const nextSequence = (lastDraft?.sequence ?? 1) + 1;

  // 3. Create the draft — status ALWAYS "pending" (never auto-approved)
  const draft = await prisma.emailDraft.create({
    data: {
      leadId: lead.id,
      subject,
      body,
      bodyText: body, // plain text
      isFollowUp: true,
      followUpNumber: nextSequence - 1,
      sequence: nextSequence,
      approvalStatus: 'pending',   // ← MUST remain pending — manual approval required
      checkHasEmail: true,
      checkPersonalized: true,
      checkNotDuplicate: true,
      checkDailyLimit: false,      // will be checked at send time
      checkLeadQuality: true,
      allChecksPass: false,        // will be re-verified at send time
    },
  });

  // 4. Update the reply to indicate a follow-up was generated
  await prisma.outreachReply.update({
    where: { id: replyId },
    data: {
      actionTaken: 'prepared_followup',
      processedAt: new Date(),
      isProcessed: true,
    },
  });

  // 5. Log activity
  await prisma.activity.create({
    data: {
      leadId: lead.id,
      type: 'follow_up_draft_created',
      content: `Follow-up draft created from reply (${reply.classification ?? 'UNKNOWN'}). Draft ID: ${draft.id}. Awaiting manual approval.`,
    },
  });

  return { success: true, draftId: draft.id };
}
