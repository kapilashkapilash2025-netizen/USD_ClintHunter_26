import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { generateDailyReportMarkdown } from '@/lib/reports/daily-report';
import { format } from '@/lib/utils/date';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const dateStr = searchParams.get('date') || format(new Date(), 'yyyy-MM-dd');

    // Try to get existing report
    const existing = await prisma.dailyReport.findUnique({ where: { date: dateStr } });
    if (existing) return NextResponse.json(existing);

    // Generate new report
    const report = await generateReport(dateStr);
    return NextResponse.json(report);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to generate report' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { date } = await request.json();
    const dateStr = date || format(new Date(), 'yyyy-MM-dd');
    const report = await generateReport(dateStr, true);
    return NextResponse.json(report);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to generate report' }, { status: 500 });
  }
}

async function generateReport(dateStr: string, force = false) {
  const today = new Date(dateStr);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const [
    totalLeads,
    totalAnalyzed,
    hotLeads,
    goodLeads,
    messagesReady,
    repliesReceived,
    proposalsSent,
    clientsWon,
    followUpsDue,
  ] = await Promise.all([
    prisma.lead.count({ where: { isArchived: false } }),
    prisma.lead.count({ where: { isArchived: false, leadScore: { gt: 0 } } }),
    prisma.lead.count({ where: { isArchived: false, leadClassification: 'Hot USD Lead' } }),
    prisma.lead.count({ where: { isArchived: false, leadClassification: 'Good USD Lead' } }),
    prisma.lead.count({ where: { isArchived: false, status: 'message_ready' } }),
    prisma.lead.count({ where: { isArchived: false, status: 'replied' } }),
    prisma.lead.count({ where: { isArchived: false, status: 'proposal_sent' } }),
    prisma.lead.count({ where: { isArchived: false, status: 'won' } }),
    prisma.lead.count({
      where: {
        isArchived: false,
        followUpDate: { gte: today, lt: tomorrow },
      },
    }),
  ]);

  // Get top 3 opportunities
  const top3Leads = await prisma.lead.findMany({
    where: {
      isArchived: false,
      leadScore: { gt: 0 },
      status: { in: ['analyzed', 'hot_lead', 'message_ready'] },
    },
    orderBy: [
      { leadScore: 'desc' },
      { usdPotentialScore: 'desc' },
      { urgencyScore: 'desc' },
    ],
    take: 3,
  });

  const top3Opportunities = top3Leads.map((lead: typeof top3Leads[number]) => {
    const problems = (() => { try { return JSON.parse(lead.detectedProblems || '[]'); } catch { return []; } })();
    const contactMethod =
      lead.email ? 'Email' :
      lead.instagramUrl ? 'Instagram DM' :
      lead.whatsapp ? 'WhatsApp' :
      lead.linkedinUrl ? 'LinkedIn' : 'Website Contact';

    return {
      id: lead.id,
      businessName: lead.businessName,
      country: lead.country,
      category: lead.category,
      detectedProblem: problems[0] || lead.needDescription || 'Needs digital improvement',
      recommendedService: lead.recommendedService || 'Business Website',
      estimatedBudgetMin: lead.estimatedBudgetMin || 149,
      estimatedBudgetMax: lead.estimatedBudgetMax || 500,
      contactMethod,
      personalizedMessage: lead.messageDraftInstagram || lead.messageDraftEmail || '',
      whyContactThis: lead.whyTheyNeedHelp || `${lead.leadClassification} in ${lead.country}`,
      nextAction: lead.recommendedAction || 'Send personalized message today',
      leadScore: lead.leadScore,
      usdPotentialScore: lead.usdPotentialScore,
    };
  });

  const potentialRevenue = top3Leads.reduce((sum: number, l: typeof top3Leads[number]) => sum + (l.estimatedBudgetMin || 149), 0);

  const reportMarkdown = generateDailyReportMarkdown({
    date: dateStr,
    totalLeads,
    totalAnalyzed,
    hotLeads,
    goodLeads,
    messagesReady,
    followUpsDue,
    repliesReceived,
    proposalsSent,
    clientsWon,
    potentialRevenue,
    actualRevenue: 0,
    top3Opportunities,
  });

  const reportData = {
    date: dateStr,
    totalLeads,
    totalAnalyzed,
    hotLeads,
    goodLeads,
    messagesReady,
    followUpsDue,
    repliesReceived,
    proposalsSent,
    clientsWon,
    potentialRevenue,
    actualRevenue: 0,
    top3Opportunities: JSON.stringify(top3Opportunities),
    reportMarkdown,
  };

  const report = await prisma.dailyReport.upsert({
    where: { date: dateStr },
    update: reportData,
    create: reportData,
  });

  return { ...report, top3OpportunitiesParsed: top3Opportunities };
}
