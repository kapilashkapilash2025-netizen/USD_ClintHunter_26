import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { generateOutreachDraft } from '@/lib/outreach/outreach-draft-generator';
import type { Prisma } from '@prisma/client';

/**
 * POST /api/outreach/drafts/generate
 * Generate an outreach draft for a single lead.
 *
 * Body: { leadId: string, forceRegenerate?: boolean, channel?: string }
 *
 * Safety: never auto-sends. Always creates with approvalStatus = "pending".
 * Duplicate protection: blocks if an active draft already exists unless
 * forceRegenerate=true (which increments version and skips the old draft).
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { leadId, forceRegenerate = false, channel = 'email' } = body as {
      leadId: string;
      forceRegenerate?: boolean;
      channel?: string;
    };

    if (!leadId) {
      return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
    }

    const lead = await prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    // Duplicate prevention: check for existing active draft
    const existingDraft = await prisma.emailDraft.findFirst({
      where: {
        leadId,
        sequence: 1,
        approvalStatus: { notIn: ['skipped', 'failed', 'invalid'] },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (existingDraft && !forceRegenerate) {
      const extDraft = existingDraft as typeof existingDraft & { version?: number };
      return NextResponse.json(
        {
          error: 'An active draft already exists for this lead.',
          code: 'DUPLICATE_DRAFT',
          existingDraftId: existingDraft.id,
          existingVersion: extDraft.version ?? 1,
          hint: 'Pass forceRegenerate=true to create a new version.',
        },
        { status: 409 },
      );
    }

    // Get next version number
    let nextVersion = 1;
    if (existingDraft && forceRegenerate) {
      const extDraft = existingDraft as typeof existingDraft & { version?: number };
      nextVersion = (extDraft.version ?? 1) + 1;
      // Skip the old draft
      await prisma.emailDraft.update({
        where: { id: existingDraft.id },
        data: { approvalStatus: 'skipped', skippedReason: `Superseded by version ${nextVersion}` },
      });
    }

    // Get sender name from settings
    const settings = await prisma.outreachSettings.findFirst();
    const senderName = settings?.fromName ?? process.env.OUTREACH_FROM_NAME ?? 'Your Name';

    // Generate the draft
    const result = generateOutreachDraft(lead, {
      version: nextVersion,
      channel: channel as 'email' | 'whatsapp' | 'linkedin',
      senderName,
    });

    if (result.skippedReason) {
      return NextResponse.json({ skipped: true, reason: result.skippedReason }, { status: 422 });
    }

    // Save to database
    const createData: Prisma.EmailDraftUncheckedCreateInput & {
      channel?: string; version?: number; qualityScore?: number; isDemoLead?: boolean;
    } = {
      leadId,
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

    // Update lead email status
    await prisma.lead.update({
      where: { id: leadId },
      data: { emailStatus: 'draft_ready' },
    });

    return NextResponse.json({
      draft,
      qualityScore: result.qualityScore,
      qualityIssues: result.qualityIssues,
      isDemoLead: result.isDemoLead,
      version: result.version,
    });
  } catch (error) {
    console.error('POST /api/outreach/drafts/generate error:', error);
    return NextResponse.json({ error: 'Failed to generate draft' }, { status: 500 });
  }
}
