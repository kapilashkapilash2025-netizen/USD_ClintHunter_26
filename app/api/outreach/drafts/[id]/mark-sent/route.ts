import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';

/**
 * POST /api/outreach/drafts/[id]/mark-sent
 * Records that the user manually sent this message (copy-paste, email client, etc.).
 * This does NOT send any email — it only updates the status record.
 *
 * Body (optional): { sentVia?: string }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const body = await request.json().catch(() => ({}));
    const { sentVia = 'manual' } = body as { sentVia?: string };

    const draft = await prisma.emailDraft.findUnique({ where: { id: params.id } });
    if (!draft) {
      return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
    }

    if (draft.approvalStatus === 'sent') {
      return NextResponse.json({ draft, alreadySent: true });
    }

    if (!['approved', 'pending'].includes(draft.approvalStatus)) {
      return NextResponse.json(
        { error: `Draft is in status "${draft.approvalStatus}" and cannot be marked sent.` },
        { status: 422 },
      );
    }

    const now = new Date();
    const updated = await prisma.emailDraft.update({
      where: { id: params.id },
      data: {
        approvalStatus: 'sent',
        sentAt: now,
        sentVia,
        approvedAt: draft.approvedAt ?? now,
      },
    });

    await prisma.lead.update({
      where: { id: draft.leadId },
      data: { emailStatus: 'sent', lastEmailSentAt: now },
    });

    return NextResponse.json({ draft: updated, markedSent: true });
  } catch (error) {
    console.error('POST /api/outreach/drafts/[id]/mark-sent error:', error);
    return NextResponse.json({ error: 'Failed to mark draft as sent' }, { status: 500 });
  }
}
