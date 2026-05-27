import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';

/**
 * GET /api/outreach/follow-ups
 *
 * Returns leads with their contact state, grouped by follow-up status.
 * Query params:
 *   filter?: 'due_today' | 'overdue' | 'scheduled' | 'awaiting_reply' |
 *            'interested' | 'maybe_later' | 'not_interested' | 'do_not_contact' | 'all'
 *   page?:   number (default 1)
 *   limit?:  number (default 50)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const filter = searchParams.get('filter') || 'all';
    const page   = parseInt(searchParams.get('page')  || '1');
    const limit  = parseInt(searchParams.get('limit') || '50');

    const now = new Date();
    const todayEnd = new Date(now); todayEnd.setHours(23, 59, 59, 999);

    // ── Stats counts ──────────────────────────────────────────────────────────
    const [
      totalSent,
      awaitingReply,
      followUpsDue,
      followUpsScheduled,
      interested,
      maybeLater,
      notInterested,
      doNotContact,
    ] = await Promise.all([
      // Total leads where at least one message has been sent
      prisma.lead.count({
        where: { isArchived: false, emailStatus: { in: ['sent', 'replied', 'follow_up_due'] } },
      }),
      // Sent but no reply recorded
      prisma.lead.count({
        where: { isArchived: false, doNotContact: false, emailStatus: 'sent', replyStatus: null },
      }),
      // LeadContactState: nextFollowUpAt is past due and not stopped
      prisma.leadContactState.count({
        where: { doNotContact: false, nextFollowUpAt: { lte: now }, currentStatus: { notIn: ['replied_interested', 'replied_maybe_later', 'not_interested', 'do_not_contact', 'closed'] } },
      }),
      // Scheduled but not yet due
      prisma.leadContactState.count({
        where: { doNotContact: false, nextFollowUpAt: { gt: now }, currentStatus: { notIn: ['replied_interested', 'replied_maybe_later', 'not_interested', 'do_not_contact', 'closed'] } },
      }),
      prisma.leadContactState.count({ where: { currentStatus: 'replied_interested' } }),
      prisma.leadContactState.count({ where: { currentStatus: 'replied_maybe_later' } }),
      prisma.leadContactState.count({ where: { currentStatus: 'not_interested' } }),
      prisma.lead.count({ where: { doNotContact: true } }),
    ]);

    // ── Lead rows with contact state ──────────────────────────────────────────
    const contactStateWhere: Record<string, unknown> = {};

    if (filter === 'due_today') {
      contactStateWhere.nextFollowUpAt = { gte: new Date(now.setHours(0,0,0,0)), lte: todayEnd };
      contactStateWhere.doNotContact = false;
    } else if (filter === 'overdue') {
      contactStateWhere.nextFollowUpAt = { lt: new Date(new Date().setHours(0,0,0,0)) };
      contactStateWhere.doNotContact = false;
    } else if (filter === 'scheduled') {
      contactStateWhere.nextFollowUpAt = { gt: new Date() };
      contactStateWhere.doNotContact = false;
    } else if (filter === 'awaiting_reply') {
      contactStateWhere.currentStatus = 'sent';
    } else if (filter === 'interested') {
      contactStateWhere.currentStatus = 'replied_interested';
    } else if (filter === 'maybe_later') {
      contactStateWhere.currentStatus = 'replied_maybe_later';
    } else if (filter === 'not_interested') {
      contactStateWhere.currentStatus = 'not_interested';
    } else if (filter === 'do_not_contact') {
      contactStateWhere.doNotContact = true;
    }

    // We join through LeadContactState → Lead
    const contactStates = await (prisma as unknown as {
      leadContactState: {
        findMany: (args: unknown) => Promise<unknown[]>;
        count: (args: unknown) => Promise<number>;
      };
    }).leadContactState.findMany({
      where: contactStateWhere,
      include: {
        lead: {
          select: {
            id: true, businessName: true, contactPerson: true,
            category: true, country: true, city: true,
            email: true, leadScore: true, leadClassification: true,
            estimatedBudgetMin: true, estimatedBudgetMax: true,
            doNotContact: true, emailStatus: true, replyStatus: true,
            lastEmailSentAt: true, source: true,
          },
        },
      },
      orderBy: [{ nextFollowUpAt: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }) as Array<{
      id: string;
      leadId: string;
      currentStatus: string;
      lastContactedAt: Date | null;
      nextFollowUpAt: Date | null;
      followUpCount: number;
      maxFollowUps: number;
      doNotContact: boolean;
      stopReason: string | null;
      lead: {
        id: string; businessName: string; contactPerson: string | null;
        category: string; country: string; city: string | null;
        email: string | null; leadScore: number; leadClassification: string | null;
        estimatedBudgetMin: number | null; estimatedBudgetMax: number | null;
        doNotContact: boolean; emailStatus: string | null; replyStatus: string | null;
        lastEmailSentAt: Date | null; source: string;
      };
    }>;

    // For leads with no contact state, show those that have been sent at minimum
    // (only when filter = 'all' or 'awaiting_reply')
    let extraLeads: typeof contactStates = [];
    if (filter === 'all' || filter === 'awaiting_reply') {
      const stateLeadIds = contactStates.map(s => s.leadId);
      const rawLeads = await prisma.lead.findMany({
        where: {
          isArchived: false,
          emailStatus: { in: ['sent', 'draft_ready', 'approved'] },
          id: { notIn: stateLeadIds },
          doNotContact: false,
        },
        select: {
          id: true, businessName: true, contactPerson: true,
          category: true, country: true, city: true,
          email: true, leadScore: true, leadClassification: true,
          estimatedBudgetMin: true, estimatedBudgetMax: true,
          doNotContact: true, emailStatus: true, replyStatus: true,
          lastEmailSentAt: true, source: true,
        },
        take: Math.max(0, limit - contactStates.length),
      });

      // Shape these into the same structure with a synthetic contact state
      extraLeads = rawLeads.map(l => ({
        id: `synthetic-${l.id}`,
        leadId: l.id,
        currentStatus: l.emailStatus ?? 'sent',
        lastContactedAt: l.lastEmailSentAt,
        nextFollowUpAt: null,
        followUpCount: 0,
        maxFollowUps: 3,
        doNotContact: l.doNotContact,
        stopReason: null,
        lead: l,
      }));
    }

    const rows = [...contactStates, ...extraLeads];

    return NextResponse.json({
      stats: { totalSent, awaitingReply, followUpsDue, followUpsScheduled, interested, maybeLater, notInterested, doNotContact },
      rows,
      total: rows.length,
      filter,
    });
  } catch (error) {
    console.error('GET /api/outreach/follow-ups error:', error);
    return NextResponse.json({ error: 'Failed to fetch follow-ups' }, { status: 500 });
  }
}
