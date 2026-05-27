/**
 * POST /api/outreach/leads/[id]/do-not-contact
 *
 * Marks a lead as Do Not Contact.
 * - Sets lead.doNotContact = true
 * - Sets lead.emailStatus = 'do_not_contact'
 * - Cancels (skips) all pending/approved drafts for this lead
 * - Logs an activity
 *
 * DELETE — removes the DNC flag (re-enables outreach)
 */

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';

export async function POST(
  _request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const { id } = params;

    const lead = await prisma.lead.findUnique({
      where: { id },
      select: { id: true, businessName: true },
    });
    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    // Mark lead as DNC
    await prisma.lead.update({
      where: { id },
      data: {
        doNotContact: true,
        emailStatus: 'do_not_contact',
      },
    });

    // Cancel all pending / approved email drafts
    const cancelled = await prisma.emailDraft.updateMany({
      where: {
        leadId: id,
        approvalStatus: { in: ['pending', 'approved'] },
      },
      data: {
        approvalStatus: 'skipped',
        skippedReason: 'Lead marked Do Not Contact',
      },
    });

    // Cancel all Phase 8 follow-up records (scheduled, pending, approved)
    const cancelledFU = await (prisma as unknown as {
      outreachFollowUp: {
        updateMany: (a: unknown) => Promise<{ count: number }>;
      };
    }).outreachFollowUp.updateMany({
      where: {
        leadId: id,
        status: { in: ['scheduled', 'pending', 'approved'] },
      },
      data: {
        status: 'cancelled',
        skippedReason: 'Lead marked Do Not Contact',
      },
    });

    // Update LeadContactState
    await (prisma as unknown as {
      leadContactState: {
        upsert: (a: unknown) => Promise<unknown>;
      };
    }).leadContactState.upsert({
      where: { leadId: id },
      create: {
        leadId: id,
        currentStatus: 'do_not_contact',
        doNotContact: true,
        nextFollowUpAt: null,
        stopReason: 'Manually marked Do Not Contact',
      },
      update: {
        currentStatus: 'do_not_contact',
        doNotContact: true,
        nextFollowUpAt: null,
        stopReason: 'Manually marked Do Not Contact',
      },
    });

    // Log activity
    await prisma.activity.create({
      data: {
        leadId: id,
        type: 'do_not_contact_set',
        content: `Lead manually marked Do Not Contact. ${cancelled.count} draft(s) and ${cancelledFU.count} follow-up(s) cancelled.`,
      },
    });

    return NextResponse.json({
      success: true,
      message: `"${lead.businessName}" marked Do Not Contact. ${cancelled.count} draft(s) and ${cancelledFU.count} follow-up(s) cancelled.`,
      cancelledDrafts: cancelled.count,
      cancelledFollowUps: cancelledFU.count,
    });
  } catch (error) {
    console.error('[leads/do-not-contact POST]', error);
    return NextResponse.json({ error: 'Failed to mark Do Not Contact' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const { id } = params;

    const lead = await prisma.lead.findUnique({
      where: { id },
      select: { id: true, businessName: true },
    });
    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    await prisma.lead.update({
      where: { id },
      data: {
        doNotContact: false,
        emailStatus: 'none',
      },
    });

    await prisma.activity.create({
      data: {
        leadId: id,
        type: 'do_not_contact_removed',
        content: 'Do Not Contact flag removed. Lead is available for outreach again.',
      },
    });

    return NextResponse.json({
      success: true,
      message: `Do Not Contact flag removed for "${lead.businessName}".`,
    });
  } catch (error) {
    console.error('[leads/do-not-contact DELETE]', error);
    return NextResponse.json({ error: 'Failed to remove DNC flag' }, { status: 500 });
  }
}
