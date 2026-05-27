/**
 * POST /api/outreach/replies/[id]/classify
 *
 * Classifies an OutreachReply (or re-classifies with manual override).
 *
 * Body: { classification?: ReplyClassification }
 *   - If provided → use that classification (manual override)
 *   - If omitted  → run rule-based classifier on reply body/snippet
 *
 * Side effects:
 *   - Updates outreachReply.classification + classifiedAt
 *   - If DO_NOT_CONTACT → sets lead.doNotContact = true
 *   - If NOT_INTERESTED → sets lead.emailStatus = 'not_interested'
 */

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { classifyReply, ReplyClassification } from '@/lib/outreach/reply-classifier';

const VALID_CLASSIFICATIONS: ReplyClassification[] = [
  'INTERESTED', 'ASKED_QUESTION', 'NOT_INTERESTED', 'DO_NOT_CONTACT', 'AUTO_REPLY', 'UNKNOWN',
];

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const { id } = params;
    const body = await request.json().catch(() => ({}));
    const manualClassification: ReplyClassification | undefined = body.classification;

    // Validate manual classification if provided
    if (manualClassification && !VALID_CLASSIFICATIONS.includes(manualClassification)) {
      return NextResponse.json(
        { error: `Invalid classification. Must be one of: ${VALID_CLASSIFICATIONS.join(', ')}` },
        { status: 400 },
      );
    }

    const reply = await prisma.outreachReply.findUnique({
      where: { id },
      select: { id: true, leadId: true, snippet: true, body: true },
    });

    if (!reply) {
      return NextResponse.json({ error: 'Reply not found' }, { status: 404 });
    }

    let classification: ReplyClassification;
    let confidence = 100;
    let matchedKeywords: string[] = [];
    let reasoning = '';

    if (manualClassification) {
      // Manual override — user knows best
      classification = manualClassification;
      reasoning = 'Manual classification by user';
    } else {
      // Run rule-based classifier
      const text = reply.body || reply.snippet || '';
      const result = classifyReply(text);
      classification = result.classification;
      confidence = result.confidence;
      matchedKeywords = result.matchedKeywords;
      reasoning = result.reasoning;
    }

    // Update the reply
    const updated = await prisma.outreachReply.update({
      where: { id },
      data: {
        classification,
        classifiedAt: new Date(),
      },
    });

    // Side effects based on classification
    if (classification === 'DO_NOT_CONTACT') {
      await prisma.lead.update({
        where: { id: reply.leadId },
        data: {
          doNotContact: true,
          emailStatus: 'do_not_contact',
        },
      });
      await prisma.activity.create({
        data: {
          leadId: reply.leadId,
          type: 'do_not_contact_set',
          content: `Lead marked Do Not Contact based on reply classification. Reason: ${reasoning}`,
        },
      });
    } else if (classification === 'NOT_INTERESTED') {
      await prisma.lead.update({
        where: { id: reply.leadId },
        data: { emailStatus: 'not_interested' },
      });
    } else if (classification === 'INTERESTED') {
      await prisma.lead.update({
        where: { id: reply.leadId },
        data: { emailStatus: 'replied', replyStatus: 'interested' },
      });
    } else if (classification === 'ASKED_QUESTION') {
      await prisma.lead.update({
        where: { id: reply.leadId },
        data: { emailStatus: 'replied', replyStatus: 'needs_info' },
      });
    }

    return NextResponse.json({
      reply: updated,
      classification,
      confidence,
      matchedKeywords,
      reasoning,
    });
  } catch (error) {
    console.error('[replies/classify]', error);
    return NextResponse.json({ error: 'Failed to classify reply' }, { status: 500 });
  }
}
