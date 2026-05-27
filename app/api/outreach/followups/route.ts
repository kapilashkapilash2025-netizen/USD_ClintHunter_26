import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { buildEmailBody, DraftInput } from '@/lib/email/draft-generator';
import { runSafetyChecks } from '@/lib/email/safety-checks';

// GET — list follow-up tasks (due or all)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'pending';
    const dueOnly = searchParams.get('due') === 'true';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const where: Record<string, unknown> = {};
    if (status !== 'all') where.status = status;
    if (dueOnly) where.dueDate = { lte: new Date() };

    const [tasks, total] = await Promise.all([
      prisma.followUpTask.findMany({
        where,
        include: {
          lead: {
            select: {
              id: true, businessName: true, contactPerson: true,
              category: true, country: true, email: true,
              leadScore: true, leadClassification: true,
              emailStatus: true, replyStatus: true,
            },
          },
        },
        orderBy: [{ dueDate: 'asc' }, { priority: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.followUpTask.count({ where }),
    ]);

    return NextResponse.json({ tasks, total, page, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    console.error('GET /api/outreach/followups error:', error);
    return NextResponse.json({ error: 'Failed to fetch follow-up tasks' }, { status: 500 });
  }
}

// POST — generate follow-up email drafts for leads with no reply after N days
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { generateDue, leadIds } = body as {
      generateDue?: boolean;
      leadIds?: string[];
    };

    const settings = await prisma.outreachSettings.findFirst();
    const fromName = settings?.fromName || process.env.OUTREACH_FROM_NAME || 'Your Name';
    const fromWebsite = process.env.OUTREACH_FROM_WEBSITE || '';
    const signature = settings?.emailSignature || fromName;
    const complianceFooter = settings?.complianceFooter ||
      "If this is not relevant, please reply 'not interested' and I won't follow up.";

    let leads: Awaited<ReturnType<typeof prisma.lead.findMany>>;

    if (generateDue) {
      // Find leads that sent sequence 1 2+ days ago with no reply
      const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);

      leads = await prisma.lead.findMany({
        where: {
          isArchived: false,
          doNotContact: false,
          emailStatus: 'sent',
          replyStatus: null, // no reply received
          lastEmailSentAt: { lte: twoDaysAgo },
          email: { not: null },
        },
        take: 30,
      });
    } else if (leadIds && leadIds.length > 0) {
      leads = await prisma.lead.findMany({ where: { id: { in: leadIds } } });
    } else {
      return NextResponse.json({ error: 'Provide leadIds or generateDue=true' }, { status: 400 });
    }

    let generated = 0;
    const errors: string[] = [];

    for (const lead of leads) {
      try {
        // Determine which sequence to generate
        const sentCount = await prisma.emailDraft.count({
          where: { leadId: lead.id, approvalStatus: 'sent' },
        });

        const nextSequence = sentCount + 1;
        if (nextSequence > 3) continue; // max 3 emails per lead

        // Check there's no pending/approved draft for this sequence
        const existingDraft = await prisma.emailDraft.findFirst({
          where: {
            leadId: lead.id,
            sequence: nextSequence,
            approvalStatus: { in: ['pending', 'approved'] },
          },
        });
        if (existingDraft) continue;

        const problems: string[] = (() => {
          try { return JSON.parse(lead.detectedProblems || '[]'); } catch { return []; }
        })();

        const draftInput: DraftInput = {
          businessName: lead.businessName,
          contactPerson: lead.contactPerson || undefined,
          category: lead.category,
          country: lead.country,
          city: lead.city || undefined,
          detectedProblems: problems,
          recommendedService: lead.recommendedService || 'Professional Business Website',
          estimatedBudgetMin: lead.estimatedBudgetMin || 149,
          estimatedBudgetMax: lead.estimatedBudgetMax || 500,
          pitchAngle: lead.pitchAngle || 'Improve your online presence and attract more customers',
          fromName,
          fromWebsite,
          signature,
          complianceFooter,
        };

        const draft = buildEmailBody(nextSequence, draftInput);

        const checks = await runSafetyChecks(lead.id, draft.body, draft.subject, {
          dailySendLimit: settings?.dailySendLimit || 20,
        });

        await prisma.emailDraft.create({
          data: {
            leadId: lead.id,
            subject: draft.subject,
            body: draft.body,
            bodyText: draft.bodyText,
            isFollowUp: nextSequence > 1,
            followUpNumber: nextSequence > 1 ? nextSequence - 1 : null,
            sequence: nextSequence,
            approvalStatus: 'pending',
            checkHasEmail: checks.checks.hasEmail.pass,
            checkPersonalized: checks.checks.isPersonalized.pass,
            checkNotDuplicate: checks.checks.notDuplicate.pass,
            checkDailyLimit: checks.checks.withinDailyLimit.pass,
            checkLeadQuality: checks.checks.leadQuality.pass,
            allChecksPass: checks.allPass,
          },
        });

        // Mark the follow-up task as done
        await prisma.followUpTask.updateMany({
          where: {
            leadId: lead.id,
            taskType: 'send_followup',
            status: 'pending',
          },
          data: { status: 'done', completedAt: new Date() },
        });

        await prisma.lead.update({
          where: { id: lead.id },
          data: { emailStatus: 'follow_up_due' },
        });

        generated++;
      } catch (err) {
        errors.push(`${lead.businessName}: ${String(err)}`);
      }
    }

    return NextResponse.json({ generated, errors, total: leads.length });
  } catch (error) {
    console.error('POST /api/outreach/followups error:', error);
    return NextResponse.json({ error: 'Failed to generate follow-ups' }, { status: 500 });
  }
}
