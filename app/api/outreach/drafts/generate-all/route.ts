import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { generateOutreachDraft } from '@/lib/outreach/outreach-draft-generator';
import type { Prisma } from '@prisma/client';

/**
 * POST /api/outreach/drafts/generate-all
 * Generate outreach drafts for all eligible leads in one pass.
 *
 * Body: {
 *   skipExisting?: boolean    (default true  — skip leads with existing active drafts)
 *   includeAll?: boolean      (default true  — include all leads, not just hot/good)
 *   channel?: string          (default "email")
 * }
 *
 * Returns: { drafted, skipped, failed, total, results[] }
 *
 * Safety: all drafts created with approvalStatus = "pending". No auto-send.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const {
      skipExisting = true,
      includeAll = true,
      channel = 'email',
    } = body as {
      skipExisting?: boolean;
      includeAll?: boolean;
      channel?: string;
    };

    const settings = await prisma.outreachSettings.findFirst();
    const senderName = settings?.fromName ?? process.env.OUTREACH_FROM_NAME ?? 'Your Name';

    // Fetch leads
    const whereClause: Prisma.LeadWhereInput = {
      isArchived: false,
      doNotContact: false,
    };
    if (!includeAll) {
      whereClause.leadClassification = { in: ['Hot USD Lead', 'Good USD Lead'] };
    }

    const leads = await prisma.lead.findMany({ where: whereClause, take: 200 });

    const results: Array<{
      leadId: string;
      businessName: string;
      status: 'drafted' | 'skipped' | 'failed';
      reason?: string;
      draftId?: string;
      qualityScore?: number;
      isDemoLead?: boolean;
      version?: number;
    }> = [];

    let drafted = 0;
    let skipped = 0;
    let failed = 0;

    for (const lead of leads) {
      try {
        // Duplicate check
        if (skipExisting) {
          const existing = await prisma.emailDraft.findFirst({
            where: {
              leadId: lead.id,
              sequence: 1,
              approvalStatus: { notIn: ['skipped', 'failed', 'invalid'] },
            },
          });
          if (existing) {
            results.push({
              leadId: lead.id,
              businessName: lead.businessName,
              status: 'skipped',
              reason: 'Active draft already exists',
            });
            skipped++;
            continue;
          }
        }

        // Generate draft
        const result = generateOutreachDraft(lead, {
          version: 1,
          channel: channel as 'email' | 'whatsapp' | 'linkedin',
          senderName,
        });

        if (result.skippedReason) {
          results.push({
            leadId: lead.id,
            businessName: lead.businessName,
            status: 'skipped',
            reason: result.skippedReason,
          });
          skipped++;
          continue;
        }

        // Save draft
        const createData: Prisma.EmailDraftUncheckedCreateInput & {
          channel?: string; version?: number; qualityScore?: number; isDemoLead?: boolean;
        } = {
          leadId: lead.id,
          subject: result.subject,
          body: result.bodyHtml,
          bodyText: result.body,
          isFollowUp: false,
          sequence: 1,
          approvalStatus: 'pending',
          checkHasEmail: !!lead.email,
          checkPersonalized: result.body.includes(lead.businessName),
          checkNotDuplicate: true,
          checkDailyLimit: true,
          checkLeadQuality: result.qualityScore >= 60,
          allChecksPass: result.qualityScore >= 60 && !!lead.email,
          channel: result.channel,
          version: result.version,
          qualityScore: result.qualityScore,
          isDemoLead: result.isDemoLead,
        };

        const draft = await prisma.emailDraft.create({ data: createData });

        await prisma.lead.update({
          where: { id: lead.id },
          data: { emailStatus: 'draft_ready' },
        });

        results.push({
          leadId: lead.id,
          businessName: lead.businessName,
          status: 'drafted',
          draftId: draft.id,
          qualityScore: result.qualityScore,
          isDemoLead: result.isDemoLead,
          version: result.version,
        });
        drafted++;
      } catch (err) {
        results.push({
          leadId: lead.id,
          businessName: lead.businessName,
          status: 'failed',
          reason: String(err),
        });
        failed++;
      }
    }

    return NextResponse.json({
      drafted,
      skipped,
      failed,
      total: leads.length,
      results,
      message: `Generated ${drafted} draft${drafted !== 1 ? 's' : ''} — ${skipped} skipped, ${failed} failed.`,
    });
  } catch (error) {
    console.error('POST /api/outreach/drafts/generate-all error:', error);
    return NextResponse.json({ error: 'Failed to generate drafts' }, { status: 500 });
  }
}
