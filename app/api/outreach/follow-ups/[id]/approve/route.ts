import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';

/**
 * POST /api/outreach/follow-ups/[id]/approve
 *
 * Approves a pending follow-up draft.
 * - Follow-up must be in "pending" status
 * - Never sends anything — only marks as approved for manual sending
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const fu = await (prisma as unknown as {
      outreachFollowUp: {
        findUnique: (a: unknown) => Promise<{
          id: string; status: string; leadId: string;
          lead: { businessName: string; email: string | null };
        } | null>;
      };
    }).outreachFollowUp.findUnique({
      where: { id: params.id },
      include: { lead: { select: { businessName: true, email: true } } },
    });

    if (!fu) return NextResponse.json({ error: 'Follow-up not found' }, { status: 404 });
    if (fu.status === 'approved') return NextResponse.json({ followUp: fu, alreadyApproved: true });
    if (fu.status !== 'pending') {
      return NextResponse.json(
        { error: `Cannot approve follow-up in status "${fu.status}"` },
        { status: 422 },
      );
    }
    if (!fu.lead?.email) {
      return NextResponse.json({ error: 'Lead has no email — cannot approve' }, { status: 422 });
    }

    const updated = await (prisma as unknown as {
      outreachFollowUp: {
        update: (a: unknown) => Promise<unknown>;
      };
    }).outreachFollowUp.update({
      where: { id: params.id },
      data: { status: 'approved', approvedAt: new Date() },
    });

    await (prisma as unknown as {
      leadContactState: {
        upsert: (a: unknown) => Promise<unknown>;
      };
    }).leadContactState.upsert({
      where: { leadId: fu.leadId },
      create: { leadId: fu.leadId, currentStatus: 'approved', followUpCount: 1, maxFollowUps: 3 },
      update: { currentStatus: 'approved' },
    });

    return NextResponse.json({ followUp: updated, approved: true });
  } catch (error) {
    console.error(`POST /api/outreach/follow-ups/${params.id}/approve error:`, error);
    return NextResponse.json({ error: 'Failed to approve follow-up' }, { status: 500 });
  }
}
