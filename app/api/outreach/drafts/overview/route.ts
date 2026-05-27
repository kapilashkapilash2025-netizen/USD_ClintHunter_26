import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';

/**
 * GET /api/outreach/drafts/overview
 * Returns:
 *  - stats: summary counts for the 8 stat cards
 *  - leads: all active leads with their latest draft (for the lead table)
 *
 * Query params:
 *   category?: string
 *   country?:  string
 *   draftStatus?: string  (pending|approved|sent|replied|not_interested|skipped|no_draft)
 *   minScore?: number
 *   maxScore?: number
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const filterCategory = searchParams.get('category') || '';
    const filterCountry = searchParams.get('country') || '';
    const filterDraftStatus = searchParams.get('draftStatus') || '';
    const filterMinScore = parseInt(searchParams.get('minScore') || '0');
    const filterMaxScore = parseInt(searchParams.get('maxScore') || '100');

    // --- Stats ---
    const [
      totalLeads,
      hotLeads,
      drafted,
      approved,
      sent,
      replied,
      notInterested,
      skipped,
    ] = await Promise.all([
      prisma.lead.count({ where: { isArchived: false } }),
      prisma.lead.count({ where: { isArchived: false, leadClassification: { in: ['Hot USD Lead', 'Good USD Lead'] } } }),
      prisma.emailDraft.count({ where: { approvalStatus: { in: ['pending', 'approved'] }, sequence: 1 } }),
      prisma.emailDraft.count({ where: { approvalStatus: 'approved', sequence: 1 } }),
      prisma.emailDraft.count({ where: { approvalStatus: 'sent', sequence: 1 } }),
      prisma.emailDraft.count({ where: { approvalStatus: 'replied', sequence: 1 } }),
      prisma.emailDraft.count({ where: { approvalStatus: 'not_interested', sequence: 1 } }),
      prisma.emailDraft.count({ where: { approvalStatus: 'skipped', sequence: 1 } }),
    ]);

    // --- Leads with latest draft ---
    const leadWhere: Record<string, unknown> = { isArchived: false };
    if (filterCategory) leadWhere.category = { contains: filterCategory };
    if (filterCountry) leadWhere.country = { contains: filterCountry };
    if (filterMinScore > 0 || filterMaxScore < 100) {
      leadWhere.leadScore = { gte: filterMinScore, lte: filterMaxScore };
    }

    const leadsRaw = await prisma.lead.findMany({
      where: leadWhere,
      orderBy: [{ leadScore: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        businessName: true,
        contactPerson: true,
        category: true,
        country: true,
        city: true,
        email: true,
        leadScore: true,
        leadClassification: true,
        estimatedBudgetMin: true,
        estimatedBudgetMax: true,
        doNotContact: true,
        source: true,
        emailStatus: true,
        emailDrafts: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            subject: true,
            body: true,
            bodyText: true,
            approvalStatus: true,
            sequence: true,
            createdAt: true,
            sentAt: true,
            qualityScore: true,
            isDemoLead: true,
            channel: true,
            version: true,
            allChecksPass: true,
            checkHasEmail: true,
            checkPersonalized: true,
            checkNotDuplicate: true,
            checkDailyLimit: true,
            checkLeadQuality: true,
            skippedReason: true,
          },
        },
      },
    });

    // Attach latestDraft and compute draftStatus for filter
    type LeadWithDraft = (typeof leadsRaw)[0] & {
      latestDraft: (typeof leadsRaw)[0]['emailDrafts'][0] | null;
      draftStatus: string;
    };

    const leads: LeadWithDraft[] = leadsRaw.map(l => {
      const latestDraft = l.emailDrafts[0] ?? null;
      const draftStatus = latestDraft ? latestDraft.approvalStatus : 'no_draft';
      return { ...l, latestDraft, draftStatus };
    });

    // Apply draftStatus filter client-side (after join)
    const filteredLeads = filterDraftStatus
      ? leads.filter(l => l.draftStatus === filterDraftStatus)
      : leads;

    return NextResponse.json({
      stats: { totalLeads, hotLeads, drafted, approved, sent, replied, notInterested, skipped },
      leads: filteredLeads,
      total: filteredLeads.length,
    });
  } catch (error) {
    console.error('GET /api/outreach/drafts/overview error:', error);
    return NextResponse.json({ error: 'Failed to fetch overview' }, { status: 500 });
  }
}
