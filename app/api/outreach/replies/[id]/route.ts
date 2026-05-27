import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';

// PATCH — mark reply as processed, update action taken
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { actionTaken, actionNotes, isProcessed } = body as {
      actionTaken?: string;
      actionNotes?: string;
      isProcessed?: boolean;
    };

    const reply = await prisma.emailReply.findUnique({ where: { id: params.id } });
    if (!reply) return NextResponse.json({ error: 'Reply not found' }, { status: 404 });

    const updated = await prisma.emailReply.update({
      where: { id: params.id },
      data: {
        ...(actionTaken !== undefined && { actionTaken }),
        ...(actionNotes !== undefined && { actionNotes }),
        ...(isProcessed !== undefined && { isProcessed }),
      },
    });

    // If marked as processed and action is mark_not_interested, update lead
    if (actionTaken === 'mark_not_interested') {
      await prisma.lead.update({
        where: { id: reply.leadId },
        data: { doNotContact: true, emailStatus: 'not_interested' },
      });
    }

    return NextResponse.json({ reply: updated });
  } catch (error) {
    console.error('PATCH /api/outreach/replies/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update reply' }, { status: 500 });
  }
}
