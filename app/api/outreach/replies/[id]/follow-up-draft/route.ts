/**
 * POST /api/outreach/replies/[id]/follow-up-draft
 *
 * Generates a follow-up email DRAFT from a reply.
 * The draft is NEVER auto-sent. It goes to the Drafts queue for manual approval.
 *
 * Returns: { success, draftId, skippedReason? }
 */

import { NextRequest, NextResponse } from 'next/server';
import { generateFollowUpDraft } from '@/lib/outreach/follow-up-generator';

export async function POST(
  _request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const { id } = params;
    const result = await generateFollowUpDraft(id);

    if (!result.success) {
      return NextResponse.json(
        { success: false, skippedReason: result.skippedReason },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      draftId: result.draftId,
      message: `Follow-up draft created (id: ${result.draftId}). Go to Drafts tab to review and approve before sending.`,
    });
  } catch (error) {
    console.error('[replies/follow-up-draft]', error);
    return NextResponse.json({ error: 'Failed to generate follow-up draft' }, { status: 500 });
  }
}
