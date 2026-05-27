import { NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { format, startOfDay, endOfDay, todayStr } from '@/lib/utils/date';

export async function GET() {
  try {
    const today = new Date();
    const todayStart = startOfDay(today);
    const todayEnd = endOfDay(today);

    const [
      totalLeads,
      leadsToday,
      hotLeads,
      goodLeads,
      messagesReady,
      contacted,
      replied,
      interested,
      proposalsSent,
      won,
      lost,
      followUpsDue,
      byCountry,
      byStatus,
      byClassification,
    ] = await Promise.all([
      prisma.lead.count({ where: { isArchived: false } }),
      prisma.lead.count({ where: { isArchived: false, createdAt: { gte: todayStart, lte: todayEnd } } }),
      prisma.lead.count({ where: { isArchived: false, leadClassification: 'Hot USD Lead' } }),
      prisma.lead.count({ where: { isArchived: false, leadClassification: 'Good USD Lead' } }),
      prisma.lead.count({ where: { isArchived: false, status: 'message_ready' } }),
      prisma.lead.count({ where: { isArchived: false, status: 'contacted' } }),
      prisma.lead.count({ where: { isArchived: false, status: 'replied' } }),
      prisma.lead.count({ where: { isArchived: false, status: 'interested' } }),
      prisma.lead.count({ where: { isArchived: false, status: 'proposal_sent' } }),
      prisma.lead.count({ where: { isArchived: false, status: 'won' } }),
      prisma.lead.count({ where: { isArchived: false, status: 'lost' } }),
      prisma.lead.count({
        where: {
          isArchived: false,
          followUpDate: { gte: todayStart, lte: todayEnd },
          status: { notIn: ['won', 'lost'] },
        },
      }),
      prisma.lead.groupBy({ by: ['country'], where: { isArchived: false }, _count: { _all: true }, orderBy: { _count: { country: 'desc' } }, take: 10 }),
      prisma.lead.groupBy({ by: ['status'], where: { isArchived: false }, _count: { _all: true } }),
      prisma.lead.groupBy({ by: ['leadClassification'], where: { isArchived: false, leadClassification: { not: null } }, _count: { _all: true } }),
    ]);

    // Potential revenue from hot leads
    const hotLeadData = await prisma.lead.findMany({
      where: { isArchived: false, leadClassification: { in: ['Hot USD Lead', 'Good USD Lead'] } },
      select: { estimatedBudgetMin: true, estimatedBudgetMax: true },
    });

    const potentialRevenue = hotLeadData.reduce((sum: number, l: { estimatedBudgetMin: number | null }) => sum + (l.estimatedBudgetMin || 0), 0);

    const wonLeads = await prisma.lead.findMany({
      where: { isArchived: false, status: 'won' },
      select: { estimatedBudgetMin: true },
    });
    const actualRevenue = wonLeads.reduce((sum: number, l: { estimatedBudgetMin: number | null }) => sum + (l.estimatedBudgetMin || 0), 0);

    return NextResponse.json({
      totalLeads,
      leadsToday,
      hotLeads,
      goodLeads,
      messagesReady,
      contacted,
      replied,
      interested,
      proposalsSent,
      won,
      lost,
      followUpsDue,
      potentialRevenue,
      actualRevenue,
      byCountry: byCountry.map((c: { country: string; _count: { _all: number } }) => ({ country: c.country, count: c._count._all })),
      byStatus: byStatus.map((s: { status: string; _count: { _all: number } }) => ({ status: s.status, count: s._count._all })),
      byClassification: byClassification.map((c: { leadClassification: string | null; _count: { _all: number } }) => ({ classification: c.leadClassification, count: c._count._all })),
    });
  } catch (error) {
    console.error('Stats error:', error);
    return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 });
  }
}
