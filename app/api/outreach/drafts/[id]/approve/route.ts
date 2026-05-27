import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';

/**
 * POST /api/outreach/drafts/[id]/approve
 * Manually approves a pending draft.
 * The draft must be in "pending" status.
 * Approved drafts are ready for the user to copy and manually send.
 * This never triggers any automatic email send.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const draft = await prisma.emailDraft.findUnique({
      where: { id: params.id },
      include: { lead: { select: { id: true, businessName: true, email: true } } },
    });

    if (!draft) {
      return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
    }

    if (draft.approvalStatus === 'sent') {
      return NextResponse.json(
        { error: 'Cannot approve a draft that has already been marked as sent.' },
        { status: 409 },
      );
    }

    if (draft.approvalStatus === 'approved') {
      return NextResponse.json({ draft, alreadyApproved: true });
    }

    if (!draft.lead?.email) {
      return NextResponse.json(
        { error: 'Lead has no email address — cannot approve.' },
        { status: 422 },
      );
    }

    const updated = await prisma.emailDraft.update({
      where: { id: params.id },
      data: { approvalStatus: 'approved', approvedAt: new Date(), approvedBy: 'manual' },
    });

    await prisma.lead.update({
      where: { id: draft.leadId },
      data: { emailStatus: 'approved' },
    });

    return NextResponse.json({ draft: updated, approved: true });
  } catch (error) {
    console.error('POST /api/outreach/drafts/[id]/approve error:', error);
    return NextResponse.json({ error: 'Failed to approve draft' }, { status: 500 });
  }
}
