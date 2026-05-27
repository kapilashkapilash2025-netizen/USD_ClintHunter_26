import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { FOLLOW_UP_CONFIG } from '@/lib/outreach/follow-up-config';

/**
 * POST /api/outreach/replies/record
 *
 * Manually records a reply from a lead and updates their contact state.
 *
 * Body:
 *   leadId:    string (required)
 *   replyType: 'interested' | 'maybe_later' | 'not_interested' | 'question' | 'invalid'
 *   replyText?: string
 *   notes?:    string
 *   source?:   'manual' | 'email' | 'whatsapp' | 'linkedin'  (default: 'manual')
 *   draftId?:  string (which draft they replied to)
 *   followUpId?: string (which follow-up they replied to)
 *
 * Effects by replyType:
 *  interested      → status=replied_interested, stop all follow-ups
 *  maybe_later     → status=replied_maybe_later, schedule follow-up in 30 days
 *  not_interested  → status=not_interested, doNotContact=true, cancel all pending follow-ups
 *  question        → status=replied_interested (needs response), stop automated follow-ups
 *  invalid         → no status change, keep for manual review
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      leadId,
      replyType,
      replyText,
      notes,
      source = 'manual',
      draftId,
      followUpId,
    } = body as {
      leadId: string;
      replyType: string;
      replyText?: string;
      notes?: string;
      source?: string;
      draftId?: string;
      followUpId?: string;
    };

    if (!leadId) return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
    if (!replyType) return NextResponse.json({ error: 'replyType is required' }, { status: 400 });

    const validTypes = ['interested', 'maybe_later', 'not_interested', 'question', 'invalid'];
    if (!validTypes.includes(replyType)) {
      return NextResponse.json({ error: `replyType must be one of: ${validTypes.join(', ')}` }, { status: 400 });
    }

    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      select: { id: true, businessName: true },
    });
    if (!lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 });

    const now = new Date();

    // ── 1. Record the reply ────────────────────────────────────────────────────
    const reply = await (prisma as unknown as {
      leadReply: {
        create: (a: unknown) => Promise<{ id: string }>;
      };
    }).leadReply.create({
      data: {
        leadId,
        draftId: draftId ?? null,
        followUpId: followUpId ?? null,
        replyType,
        replyText: replyText ?? null,
        notes: notes ?? null,
        source,
      },
    });

    // ── 2. Determine state updates ────────────────────────────────────────────

    let newContactStatus: string | null = null;
    let newDoNotContact = false;
    let nextFollowUpAt: Date | null = null;
    let stopReason: string | null = null;
    let leadEmailStatus: string | null = null;
    let leadReplyStatus: string | null = null;
    let cancelPendingFollowUps = false;

    switch (replyType) {
      case 'interested':
        newContactStatus = 'replied_interested';
        leadEmailStatus = 'replied';
        leadReplyStatus = 'interested';
        cancelPendingFollowUps = true;
        stopReason = 'Replied: interested';
        break;

      case 'maybe_later': {
        newContactStatus = 'replied_maybe_later';
        leadEmailStatus = 'replied';
        leadReplyStatus = 'maybe_later';
        // Schedule a follow-up in 30 days
        nextFollowUpAt = new Date(now);
        nextFollowUpAt.setDate(nextFollowUpAt.getDate() + FOLLOW_UP_CONFIG.MAYBE_LATER_FOLLOW_UP_DAYS);
        cancelPendingFollowUps = true; // cancel current ones; a fresh one will be due in 30d
        break;
      }

      case 'not_interested':
        newContactStatus = 'not_interested';
        newDoNotContact = true;
        leadEmailStatus = 'not_interested';
        leadReplyStatus = 'not_interested';
        cancelPendingFollowUps = true;
        stopReason = 'Replied: not interested';
        break;

      case 'question':
        newContactStatus = 'replied_interested';
        leadEmailStatus = 'replied';
        leadReplyStatus = 'interested';
        cancelPendingFollowUps = true;
        stopReason = 'Replied with question — manual response required';
        break;

      case 'invalid':
        // No automated action — keep for manual review
        leadReplyStatus = 'not_interested'; // conservative
        break;
    }

    // ── 3. Cancel pending follow-ups if needed ────────────────────────────────
    let cancelledCount = 0;
    if (cancelPendingFollowUps) {
      const cancelled = await (prisma as unknown as {
        outreachFollowUp: {
          updateMany: (a: unknown) => Promise<{ count: number }>;
        };
      }).outreachFollowUp.updateMany({
        where: {
          leadId,
          status: { in: ['scheduled', 'pending', 'approved'] },
        },
        data: {
          status: 'cancelled',
          skippedReason: `Lead replied: ${replyType}`,
        },
      });
      cancelledCount = cancelled.count;

      // Also cancel EmailDraft follow-ups
      await prisma.emailDraft.updateMany({
        where: {
          leadId,
          isFollowUp: true,
          approvalStatus: { in: ['pending', 'approved'] },
        },
        data: {
          approvalStatus: 'skipped',
          skippedReason: `Lead replied: ${replyType}`,
        },
      });
    }

    // ── 4. Update LeadContactState ─────────────────────────────────────────────
    if (newContactStatus) {
      await (prisma as unknown as {
        leadContactState: {
          upsert: (a: unknown) => Promise<unknown>;
        };
      }).leadContactState.upsert({
        where: { leadId },
        create: {
          leadId,
          currentStatus: newContactStatus,
          doNotContact: newDoNotContact,
          nextFollowUpAt,
          stopReason,
          lastContactedAt: now,
        },
        update: {
          currentStatus: newContactStatus,
          doNotContact: newDoNotContact,
          nextFollowUpAt,
          stopReason: stopReason ?? undefined,
        },
      });
    }

    // ── 5. Update Lead ─────────────────────────────────────────────────────────
    const leadUpdate: Record<string, unknown> = {};
    if (leadEmailStatus) leadUpdate.emailStatus = leadEmailStatus;
    if (leadReplyStatus) leadUpdate.replyStatus = leadReplyStatus;
    if (newDoNotContact) leadUpdate.doNotContact = true;

    if (Object.keys(leadUpdate).length > 0) {
      await prisma.lead.update({ where: { id: leadId }, data: leadUpdate });
    }

    // ── 6. Log activity ────────────────────────────────────────────────────────
    await prisma.activity.create({
      data: {
        leadId,
        type: 'reply_recorded',
        content: `Reply recorded: ${replyType}${replyText ? ` — "${replyText.slice(0, 100)}"` : ''}. ${cancelledCount} follow-up(s) cancelled.${nextFollowUpAt ? ` Next follow-up scheduled for ${nextFollowUpAt.toISOString().split('T')[0]}.` : ''}`,
      },
    });

    return NextResponse.json({
      reply,
      replyType,
      contactStatusUpdated: newContactStatus,
      doNotContactSet: newDoNotContact,
      cancelledFollowUps: cancelledCount,
      nextFollowUpAt,
      message: buildMessage(replyType, lead.businessName, cancelledCount, nextFollowUpAt),
    });
  } catch (error) {
    console.error('POST /api/outreach/replies/record error:', error);
    return NextResponse.json({ error: 'Failed to record reply' }, { status: 500 });
  }
}

function buildMessage(replyType: string, businessName: string, cancelled: number, nextFU: Date | null): string {
  switch (replyType) {
    case 'interested':
      return `"${businessName}" marked as interested. ${cancelled} follow-up(s) cancelled. Move to proposal stage.`;
    case 'maybe_later':
      return `"${businessName}" replied maybe later. ${cancelled} follow-up(s) cancelled. Follow-up scheduled for ${nextFU?.toISOString().split('T')[0]}.`;
    case 'not_interested':
      return `"${businessName}" marked not interested. Do Not Contact flag set. ${cancelled} follow-up(s) cancelled.`;
    case 'question':
      return `"${businessName}" replied with a question. Follow-ups paused — manual response required.`;
    case 'invalid':
      return `Reply recorded as invalid for "${businessName}". Manual review required.`;
    default:
      return `Reply recorded for "${businessName}".`;
  }
}
