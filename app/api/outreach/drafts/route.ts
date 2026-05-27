import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { buildEmailBody, DraftInput } from '@/lib/email/draft-generator';
import { runSafetyChecks } from '@/lib/email/safety-checks';

// GET — list all drafts (with optional filter)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || undefined;
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const where: Record<string, unknown> = {};
    if (status) where.approvalStatus = status;

    const [drafts, total] = await Promise.all([
      prisma.emailDraft.findMany({
        where,
        include: {
          lead: {
            select: {
              id: true, businessName: true, contactPerson: true,
              category: true, country: true, city: true,
              email: true, leadScore: true, leadClassification: true,
              estimatedBudgetMin: true, estimatedBudgetMax: true,
              doNotContact: true,
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.emailDraft.count({ where }),
    ]);

    return NextResponse.json({ drafts, total, page, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    console.error('GET /api/outreach/drafts error:', error);
    return NextResponse.json({ error: 'Failed to fetch drafts' }, { status: 500 });
  }
}

// POST — generate drafts for hot/good leads that don't have one yet
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { leadIds, generateAll } = body as { leadIds?: string[]; generateAll?: boolean };

    // Get outreach settings
    const settings = await prisma.outreachSettings.findFirst();
    const fromName = settings?.fromName || process.env.OUTREACH_FROM_NAME || 'Your Name';
    const fromWebsite = process.env.OUTREACH_FROM_WEBSITE || '';
    const signature = settings?.emailSignature || fromName;
    const complianceFooter = settings?.complianceFooter ||
      "If this is not relevant, please reply 'not interested' and I won't follow up.";

    let leads;
    if (generateAll) {
      leads = await prisma.lead.findMany({
        where: {
          isArchived: false,
          doNotContact: false,
          email: { not: null },
          leadClassification: { in: ['Hot USD Lead', 'Good USD Lead'] },
          emailDrafts: { none: { sequence: 1 } }, // no initial draft yet
        },
        take: 50,
      });
    } else if (leadIds && leadIds.length > 0) {
      leads = await prisma.lead.findMany({ where: { id: { in: leadIds } } });
    } else {
      return NextResponse.json({ error: 'Provide leadIds or generateAll=true' }, { status: 400 });
    }

    let generated = 0;
    const errors: string[] = [];

    for (const lead of leads) {
      try {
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

        const draft = buildEmailBody(1, draftInput);

        // Run safety checks
        const checks = await runSafetyChecks(lead.id, draft.body, draft.subject, {
          dailySendLimit: settings?.dailySendLimit || 20,
        });

        await prisma.emailDraft.create({
          data: {
            leadId: lead.id,
            subject: draft.subject,
            body: draft.body,
            bodyText: draft.bodyText,
            isFollowUp: false,
            sequence: 1,
            approvalStatus: 'pending',
            checkHasEmail: checks.checks.hasEmail.pass,
            checkPersonalized: checks.checks.isPersonalized.pass,
            checkNotDuplicate: checks.checks.notDuplicate.pass,
            checkDailyLimit: checks.checks.withinDailyLimit.pass,
            checkLeadQuality: checks.checks.leadQuality.pass,
            allChecksPass: checks.allPass,
          },
        });

        // Update lead email status
        await prisma.lead.update({
          where: { id: lead.id },
          data: { emailStatus: 'draft_ready' },
        });

        generated++;
      } catch (err) {
        errors.push(`${lead.businessName}: ${String(err)}`);
      }
    }

    return NextResponse.json({ generated, errors, total: leads.length });
  } catch (error) {
    console.error('POST /api/outreach/drafts error:', error);
    return NextResponse.json({ error: 'Failed to generate drafts' }, { status: 500 });
  }
}
