import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { format } from '@/lib/utils/date';

// GET — get today's (or a specific date's) outreach report
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date') || format(new Date(), 'yyyy-MM-dd');

    let report = await prisma.dailyOutreachReport.findUnique({ where: { date } });

    if (!report) {
      // Build it on the fly
      report = await buildReport(date);
    }

    return NextResponse.json({ report });
  } catch (error) {
    console.error('GET /api/outreach/report error:', error);
    return NextResponse.json({ error: 'Failed to fetch report' }, { status: 500 });
  }
}

// POST — force-generate / refresh the outreach report for a date
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const date = (body as { date?: string }).date || format(new Date(), 'yyyy-MM-dd');

    const report = await buildReport(date, true);
    return NextResponse.json({ report });
  } catch (error) {
    console.error('POST /api/outreach/report error:', error);
    return NextResponse.json({ error: 'Failed to generate report' }, { status: 500 });
  }
}

// ── Build report from live DB data ───────────────────────────────────────────
async function buildReport(date: string, upsert = false) {
  const dayStart = new Date(date);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

  const [
    draftsCreated, draftsApproved, emailsSent, repliesReceived,
    interestedReplies, notInterested, followUpsDue,
  ] = await Promise.all([
    prisma.emailDraft.count({ where: { createdAt: { gte: dayStart, lt: dayEnd } } }),
    prisma.emailDraft.count({ where: { approvedAt: { gte: dayStart, lt: dayEnd } } }),
    prisma.emailDraft.count({ where: { sentAt: { gte: dayStart, lt: dayEnd }, approvalStatus: 'sent' } }),
    prisma.emailReply.count({ where: { receivedAt: { gte: dayStart, lt: dayEnd } } }),
    prisma.emailReply.count({
      where: {
        receivedAt: { gte: dayStart, lt: dayEnd },
        classification: { in: ['interested', 'asked_price', 'asked_demo'] },
      },
    }),
    prisma.emailReply.count({
      where: { receivedAt: { gte: dayStart, lt: dayEnd }, classification: 'not_interested' },
    }),
    prisma.followUpTask.count({
      where: { dueDate: { lte: dayEnd }, status: 'pending' },
    }),
  ]);

  // Top 3 opportunities: leads with interested replies that have no follow-up task done
  const topLeads = await prisma.lead.findMany({
    where: {
      emailStatus: 'interested',
      isArchived: false,
    },
    orderBy: [{ leadScore: 'desc' }],
    take: 3,
    select: {
      id: true, businessName: true, category: true,
      leadScore: true, estimatedBudgetMin: true, estimatedBudgetMax: true,
      replyStatus: true, replySummary: true,
    },
  });

  const potentialRevenue = topLeads.reduce((sum: number, l: { estimatedBudgetMin: number | null }) => sum + (l.estimatedBudgetMin || 0), 0);
  const topOpportunities = JSON.stringify(topLeads);

  const reportMarkdown = generateReportMarkdown({
    date, draftsCreated, draftsApproved, emailsSent,
    repliesReceived, interestedReplies, notInterested, followUpsDue,
    topLeads, potentialRevenue,
  });

  if (upsert) {
    return prisma.dailyOutreachReport.upsert({
      where: { date },
      create: {
        date, draftsCreated, draftsApproved, emailsSent,
        repliesReceived, interestedReplies, notInterested, followUpsDue,
        potentialRevenue, topOpportunities, reportMarkdown,
      },
      update: {
        draftsCreated, draftsApproved, emailsSent,
        repliesReceived, interestedReplies, notInterested, followUpsDue,
        potentialRevenue, topOpportunities, reportMarkdown,
      },
    });
  }

  // Return with required fields to satisfy DailyOutreachReport shape
  return {
    id: `preview-${date}`,
    createdAt: new Date(),
    bounced: 0,
    date, draftsCreated, draftsApproved, emailsSent,
    repliesReceived, interestedReplies, notInterested, followUpsDue,
    potentialRevenue, topOpportunities, reportMarkdown,
  };
}

function generateReportMarkdown(data: {
  date: string;
  draftsCreated: number;
  draftsApproved: number;
  emailsSent: number;
  repliesReceived: number;
  interestedReplies: number;
  notInterested: number;
  followUpsDue: number;
  topLeads: { businessName: string; category: string; leadScore: number; estimatedBudgetMin: number | null; replyStatus: string | null; replySummary: string | null }[];
  potentialRevenue: number;
}): string {
  const replyRate = data.emailsSent > 0
    ? Math.round((data.repliesReceived / data.emailsSent) * 100)
    : 0;
  const interestRate = data.repliesReceived > 0
    ? Math.round((data.interestedReplies / data.repliesReceived) * 100)
    : 0;

  return `# 📧 Daily Outreach Report — ${data.date}

## Summary
| Metric | Count |
|--------|-------|
| Drafts Created | ${data.draftsCreated} |
| Drafts Approved | ${data.draftsApproved} |
| Emails Sent | ${data.emailsSent} |
| Replies Received | ${data.repliesReceived} |
| Interested Replies | ${data.interestedReplies} |
| Not Interested | ${data.notInterested} |
| Follow-ups Due | ${data.followUpsDue} |

## Rates
- 📊 Reply Rate: ${replyRate}%
- 🔥 Interest Rate: ${interestRate}%
- 💰 Potential Revenue: $${data.potentialRevenue.toLocaleString()}

## Top Opportunities
${data.topLeads.length === 0
    ? '_No interested leads yet today._'
    : data.topLeads.map((l, i) =>
      `${i + 1}. **${l.businessName}** (${l.category}) — Score ${l.leadScore}/100, Est. $${l.estimatedBudgetMin || '?'}\n   _${l.replySummary || l.replyStatus || 'No reply yet'}_`
    ).join('\n\n')}

---
_Generated by USD Client Hunter AI_`;
}
