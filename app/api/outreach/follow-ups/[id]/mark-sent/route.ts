import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { FOLLOW_UP_CONFIG, getScheduledDate, hasReachedMaxFollowUps } from '@/lib/outreach/follow-up-config';

/**
 * POST /api/outreach/follow-ups/[id]/mark-sent
 *
 * Records that the user manually sent this follow-up (copy-paste, email client, etc.).
 * This does NOT send any email — it only updates status records.
 *
 * After marking sent:
 * - Updates lastContactedAt on LeadContactState
 * - Increments followUpCount
 * - Sets nextFollowUpAt based on the follow-up schedule (unless this is final)
 *
 * Body: { sentVia?: string }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  // Safety: auto-send must remain disabled
  if (FOLLOW_UP_CONFIG.AUTO_SEND_ENABLED) {
    return NextResponse.json({ error: 'AUTO_SEND_ENABLED must be false' }, { status: 500 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const { sentVia = 'manual' } = body as { sentVia?: string };

    const fu = await (prisma as unknown as {
      outreachFollowUp: {
        findUnique: (a: unknown) => Promise<{
          id: string; status: string; leadId: string;
          sequenceNumber: number; sentAt: Date | null;
        } | null>;
      };
    }).outreachFollowUp.findUnique({ where: { id: params.id } });

    if (!fu) return NextResponse.json({ error: 'Follow-up not found' }, { status: 404 });
    if (fu.status === 'sent') return NextResponse.json({ followUp: fu, alreadySent: true });
    if (!['approved', 'pending'].includes(fu.status)) {
      return NextResponse.json(
        { error: `Follow-up is in status "${fu.status}" and cannot be marked sent.` },
        { status: 422 },
      );
    }

    const now = new Date();

    // Mark follow-up sent
    const updated = await (prisma as unknown as {
      outreachFollowUp: {
        update: (a: unknown) => Promise<unknown>;
      };
    }).outreachFollowUp.update({
      where: { id: params.id },
      data: {
        status: 'sent',
        sentAt: now,
        approvedAt: now,
      },
    });

    // Determine if this follow-up is the final one
    const isFinal = fu.sequenceNumber >= FOLLOW_UP_CONFIG.SEQUENCE.FINAL;

    // Compute next follow-up date
    // followUpIndex = sequenceNumber - 2 (seq2→index0, seq3→index1, seq4→index2)
    const followUpIndex = fu.sequenceNumber - 2;
    const schedDays = FOLLOW_UP_CONFIG.FOLLOW_UP_SCHEDULE_DAYS;
    const nextScheduleDays: number | undefined = schedDays[followUpIndex + 1];
    const nextFollowUpAt = (!isFinal && nextScheduleDays !== undefined)
      ? getScheduledDate(now, followUpIndex + 1)
      : null;

    // Upsert contact state
    const existingState = await (prisma as unknown as {
      leadContactState: {
        findUnique: (a: unknown) => Promise<{ id: string; followUpCount: number; maxFollowUps: number } | null>;
      };
    }).leadContactState.findUnique({ where: { leadId: fu.leadId } });

    const newFollowUpCount = (existingState?.followUpCount ?? 0) + 1;
    const newStatus = isFinal || hasReachedMaxFollowUps(newFollowUpCount) ? 'sent' : 'sent';
    const stopReason = isFinal ? 'Final follow-up sent' : undefined;

    await (prisma as unknown as {
      leadContactState: {
        upsert: (a: unknown) => Promise<unknown>;
      };
    }).leadContactState.upsert({
      where: { leadId: fu.leadId },
      create: {
        leadId: fu.leadId,
        currentStatus: newStatus,
        lastContactedAt: now,
        nextFollowUpAt,
        followUpCount: newFollowUpCount,
        maxFollowUps: 3,
        stopReason: stopReason ?? null,
      },
      update: {
        currentStatus: newStatus,
        lastContactedAt: now,
        nextFollowUpAt,
        followUpCount: newFollowUpCount,
        stopReason: stopReason ?? undefined,
      },
    });

    // Update lead
    await prisma.lead.update({
      where: { id: fu.leadId },
      data: {
        emailStatus: isFinal ? 'sent' : 'follow_up_due',
        lastEmailSentAt: now,
        followUpDueAt: nextFollowUpAt,
      },
    });

    return NextResponse.json({
      followUp: updated,
      markedSent: true,
      sentVia,
      isFinal,
      nextFollowUpAt,
      nextFollowUpScheduledDays: nextScheduleDays,
    });
  } catch (error) {
    console.error(`POST /api/outreach/follow-ups/${params.id}/mark-sent error:`, error);
    return NextResponse.json({ error: 'Failed to mark follow-up as sent' }, { status: 500 });
  }
}
