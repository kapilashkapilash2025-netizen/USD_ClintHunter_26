import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';

/**
 * POST /api/outreach/drafts/[id]/mark-replied
 * Records that this lead replied to the outreach.
 *
 * Body: { replyStatus?: 'interested' | 'not_interested' | 'maybe_later' | 'asked_price' | 'asked_demo' }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const body = await request.json().catch(() => ({}));
    const { replyStatus = 'interested' } = body as {
      replyStatus?: string;
    };

    const draft = await prisma.emailDraft.findUnique({
      where: { id: params.id },
      include: { lead: { select: { id: true } } },
    });
    if (!draft) {
      return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
    }

    // Map replyStatus → lead emailStatus and leadStatus
    const emailStatusMap: Record<string, string> = {
      interested: 'replied',
      not_interested: 'replied',
      maybe_later: 'replied',
      asked_price: 'replied',
      asked_demo: 'replied',
    };
    const leadStatusMap: Record<string, string> = {
      interested: 'hot_lead',
      not_interested: 'not_interested',
      maybe_later: 'analyzed',
      asked_price: 'hot_lead',
      asked_demo: 'hot_lead',
    };

    const emailStatus = emailStatusMap[replyStatus] ?? 'replied';
    const leadStatusUpdate = leadStatusMap[replyStatus];

    const updated = await prisma.emailDraft.update({
      where: { id: params.id },
      data: { approvalStatus: replyStatus === 'not_interested' ? 'skipped' : 'sent' },
    });

    const leadData: Record<string, unknown> = {
      emailStatus,
      replyStatus,
    };
    if (leadStatusUpdate) leadData.status = leadStatusUpdate;
    if (replyStatus === 'not_interested') leadData.doNotContact = false; // let user decide, don't auto-DNC

    await prisma.lead.update({
      where: { id: draft.leadId },
      data: leadData,
    });

    return NextResponse.json({ draft: updated, replyStatus, leadUpdated: true });
  } catch (error) {
    console.error('POST /api/outreach/drafts/[id]/mark-replied error:', error);
    return NextResponse.json({ error: 'Failed to mark as replied' }, { status: 500 });
  }
}
