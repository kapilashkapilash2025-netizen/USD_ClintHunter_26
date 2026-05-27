import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { generateFollowUpDraft } from '@/lib/outreach/follow-up-sequence-generator';
import {
  FOLLOW_UP_CONFIG,
  hasReachedMaxFollowUps,
  isFollowUpDue,
} from '@/lib/outreach/follow-up-config';

/**
 * POST /api/outreach/follow-ups/generate-due
 *
 * Generates follow-up drafts for all leads where:
 *  - The previous message was marked sent
 *  - No reply exists (not interested, interested, etc.)
 *  - doNotContact is false
 *  - followUpCount < maxFollowUps
 *  - nextFollowUpAt is due (≤ now)
 *
 * SAFETY: Only creates drafts with status="pending". Never sends anything.
 *
 * Body: { dryRun?: boolean }
 * Returns: { generated, skipped, failed, total, results[] }
 */
export async function POST(request: NextRequest) {
  // Compile-time safety check — this route must never change this
  if (FOLLOW_UP_CONFIG.AUTO_SEND_ENABLED) {
    return NextResponse.json({ error: 'AUTO_SEND_ENABLED must be false' }, { status: 500 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const { dryRun = false } = body as { dryRun?: boolean };

    const settings = await prisma.outreachSettings.findFirst();
    const senderName = settings?.fromName ?? process.env.OUTREACH_FROM_NAME ?? 'Your Name';

    const now = new Date();

    // Find leads where a follow-up is due
    const dueStates = await (prisma as unknown as {
      leadContactState: {
        findMany: (args: unknown) => Promise<Array<{
          id: string;
          leadId: string;
          currentStatus: string;
          followUpCount: number;
          maxFollowUps: number;
          nextFollowUpAt: Date | null;
          doNotContact: boolean;
          lead: {
            id: string; businessName: string; contactPerson: string | null;
            category: string; country: string; city: string | null;
            email: string | null; estimatedBudgetMin: number | null;
            estimatedBudgetMax: number | null; doNotContact: boolean;
            source: string;
          };
        }>>;
      };
    }).leadContactState.findMany({
      where: {
        doNotContact: false,
        nextFollowUpAt: { lte: now },
        currentStatus: {
          notIn: ['replied_interested', 'replied_maybe_later', 'not_interested', 'do_not_contact', 'closed'],
        },
      },
      include: {
        lead: {
          select: {
            id: true, businessName: true, contactPerson: true,
            category: true, country: true, city: true,
            email: true, estimatedBudgetMin: true, estimatedBudgetMax: true,
            doNotContact: true, source: true,
          },
        },
      },
    });

    const results: Array<{
      leadId: string;
      businessName: string;
      status: 'generated' | 'skipped' | 'failed';
      reason?: string;
      followUpId?: string;
      sequenceNumber?: number;
      isFinal?: boolean;
    }> = [];

    let generated = 0, skipped = 0, failed = 0;

    for (const state of dueStates) {
      const { lead } = state;
      try {
        // Double-check DNC
        if (lead.doNotContact || state.doNotContact) {
          results.push({ leadId: lead.id, businessName: lead.businessName, status: 'skipped', reason: 'Do Not Contact' });
          skipped++; continue;
        }

        // Check max follow-ups
        if (hasReachedMaxFollowUps(state.followUpCount)) {
          results.push({ leadId: lead.id, businessName: lead.businessName, status: 'skipped', reason: `Reached max follow-ups (${state.maxFollowUps})` });
          // Stop future scheduling
          if (!dryRun) {
            await (prisma as unknown as { leadContactState: { update: (a: unknown) => Promise<unknown> } }).leadContactState.update({
              where: { id: state.id },
              data: { nextFollowUpAt: null, stopReason: 'Max follow-ups reached', currentStatus: 'closed' },
            });
          }
          skipped++; continue;
        }

        // Determine next sequence
        const nextSeq = state.followUpCount + 2; // count=0→seq2, count=1→seq3, count=2→seq4

        // Duplicate check — active follow-up already exists for this sequence?
        const existing = await (prisma as unknown as {
          outreachFollowUp: {
            findFirst: (a: unknown) => Promise<{ id: string } | null>;
          };
        }).outreachFollowUp.findFirst({
          where: {
            leadId: lead.id,
            sequenceNumber: nextSeq,
            status: { notIn: ['skipped', 'cancelled', 'replied'] },
          },
        });
        if (existing) {
          results.push({ leadId: lead.id, businessName: lead.businessName, status: 'skipped', reason: 'Active follow-up already exists' });
          skipped++; continue;
        }

        // Generate the draft text
        const prevDraft = { subject: '', sequenceNumber: nextSeq - 1 };
        const draft = generateFollowUpDraft(lead, prevDraft, nextSeq, senderName);

        if (draft.skippedReason) {
          results.push({ leadId: lead.id, businessName: lead.businessName, status: 'skipped', reason: draft.skippedReason });
          skipped++; continue;
        }

        if (!dryRun) {
          // Create OutreachFollowUp record
          const fu = await (prisma as unknown as {
            outreachFollowUp: {
              create: (a: unknown) => Promise<{ id: string }>;
            };
          }).outreachFollowUp.create({
            data: {
              leadId: lead.id,
              sequenceNumber: nextSeq,
              subject: draft.subject,
              body: draft.body,
              bodyText: draft.body,
              status: 'pending',
              scheduledFor: state.nextFollowUpAt ?? now,
              channel: 'email',
              isDemoLead: !!lead.email && (/@example\.|\.example\./i.test(lead.email) || lead.source === 'seed' || lead.source === 'demo'),
              qualityScore: 80, // follow-ups don't need full quality scoring
            },
          });

          results.push({
            leadId: lead.id,
            businessName: lead.businessName,
            status: 'generated',
            followUpId: fu.id,
            sequenceNumber: nextSeq,
            isFinal: draft.isFinal,
          });

          // Update contact state: bump followUpCount, clear nextFollowUpAt (set again on send)
          await (prisma as unknown as {
            leadContactState: {
              update: (a: unknown) => Promise<unknown>;
            };
          }).leadContactState.update({
            where: { id: state.id },
            data: {
              followUpCount: { increment: 1 },
              nextFollowUpAt: null,
              currentStatus: 'follow_up_due',
            },
          });

          // Update lead emailStatus
          await prisma.lead.update({
            where: { id: lead.id },
            data: { emailStatus: 'follow_up_due' },
          });
        } else {
          // Dry run — just preview
          results.push({
            leadId: lead.id,
            businessName: lead.businessName,
            status: 'generated',
            sequenceNumber: nextSeq,
            isFinal: draft.isFinal,
          });
        }

        generated++;
      } catch (err) {
        results.push({ leadId: lead.id, businessName: lead.businessName, status: 'failed', reason: String(err) });
        failed++;
      }
    }

    return NextResponse.json({
      generated, skipped, failed,
      total: dueStates.length,
      dryRun,
      autoSendEnabled: FOLLOW_UP_CONFIG.AUTO_SEND_ENABLED, // always false
      message: dryRun
        ? `Dry run: ${generated} would be generated, ${skipped} skipped, ${failed} failed.`
        : `Generated ${generated} follow-up draft${generated !== 1 ? 's' : ''} — ${skipped} skipped, ${failed} failed.`,
      results,
    });
  } catch (error) {
    console.error('POST /api/outreach/follow-ups/generate-due error:', error);
    return NextResponse.json({ error: 'Failed to generate follow-ups' }, { status: 500 });
  }
}
