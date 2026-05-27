import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { runSafetyChecks } from '@/lib/email/safety-checks';
import { buildEmailBody, DraftInput } from '@/lib/email/draft-generator';

// GET — fetch single draft with full lead + check details
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const draft = await prisma.emailDraft.findUnique({
      where: { id: params.id },
      include: {
        lead: true,
      },
    });

    if (!draft) {
      return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
    }

    return NextResponse.json({ draft });
  } catch (error) {
    console.error('GET /api/outreach/drafts/[id] error:', error);
    return NextResponse.json({ error: 'Failed to fetch draft' }, { status: 500 });
  }
}

// PATCH — approve / skip / edit draft
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { action, subject, draftBody, skippedReason } = body as {
      action: 'approve' | 'skip' | 'edit';
      subject?: string;
      draftBody?: string;
      skippedReason?: string;
    };

    const draft = await prisma.emailDraft.findUnique({
      where: { id: params.id },
      include: { lead: true },
    });

    if (!draft) {
      return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
    }

    if (action === 'approve') {
      // Re-run safety checks before approving
      const settings = await prisma.outreachSettings.findFirst();
      const checks = await runSafetyChecks(
        draft.leadId,
        draft.body,
        draft.subject,
        { dailySendLimit: settings?.dailySendLimit || 20 }
      );

      const updated = await prisma.emailDraft.update({
        where: { id: params.id },
        data: {
          approvalStatus: checks.allPass ? 'approved' : 'pending',
          approvedAt: checks.allPass ? new Date() : null,
          checkHasEmail: checks.checks.hasEmail.pass,
          checkPersonalized: checks.checks.isPersonalized.pass,
          checkNotDuplicate: checks.checks.notDuplicate.pass,
          checkDailyLimit: checks.checks.withinDailyLimit.pass,
          checkLeadQuality: checks.checks.leadQuality.pass,
          allChecksPass: checks.allPass,
        },
      });

      if (!checks.allPass) {
        return NextResponse.json({
          draft: updated,
          approved: false,
          failReasons: checks.failReasons,
        }, { status: 422 });
      }

      // Update lead emailStatus
      await prisma.lead.update({
        where: { id: draft.leadId },
        data: { emailStatus: 'approved' },
      });

      return NextResponse.json({ draft: updated, approved: true });
    }

    if (action === 'skip') {
      const updated = await prisma.emailDraft.update({
        where: { id: params.id },
        data: {
          approvalStatus: 'skipped',
          skippedReason: skippedReason || 'Manually skipped',
        },
      });

      await prisma.lead.update({
        where: { id: draft.leadId },
        data: { emailStatus: 'none' },
      });

      return NextResponse.json({ draft: updated });
    }

    if (action === 'edit') {
      if (!subject && !draftBody) {
        return NextResponse.json(
          { error: 'Provide subject or body to edit' },
          { status: 400 }
        );
      }

      // Re-run personalization check on new body
      const settings = await prisma.outreachSettings.findFirst();
      const bodyToCheck = draftBody || draft.body;
      const subjectToUse = subject || draft.subject;

      const checks = await runSafetyChecks(
        draft.leadId,
        bodyToCheck,
        subjectToUse,
        { dailySendLimit: settings?.dailySendLimit || 20 }
      );

      const updated = await prisma.emailDraft.update({
        where: { id: params.id },
        data: {
          ...(subject && { subject }),
          ...(draftBody && { body: draftBody }),
          approvalStatus: 'pending', // reset to pending after edit
          approvedAt: null,
          checkHasEmail: checks.checks.hasEmail.pass,
          checkPersonalized: checks.checks.isPersonalized.pass,
          checkNotDuplicate: checks.checks.notDuplicate.pass,
          checkDailyLimit: checks.checks.withinDailyLimit.pass,
          checkLeadQuality: checks.checks.leadQuality.pass,
          allChecksPass: checks.allPass,
        },
      });

      return NextResponse.json({ draft: updated, checks: checks.checks });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('PATCH /api/outreach/drafts/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update draft' }, { status: 500 });
  }
}

// DELETE — hard delete a draft (only allowed for pending/skipped)
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const draft = await prisma.emailDraft.findUnique({ where: { id: params.id } });
    if (!draft) return NextResponse.json({ error: 'Draft not found' }, { status: 404 });

    if (draft.approvalStatus === 'sent') {
      return NextResponse.json(
        { error: 'Cannot delete a sent draft — archive the lead instead' },
        { status: 409 }
      );
    }

    await prisma.emailDraft.delete({ where: { id: params.id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('DELETE /api/outreach/drafts/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete draft' }, { status: 500 });
  }
}
