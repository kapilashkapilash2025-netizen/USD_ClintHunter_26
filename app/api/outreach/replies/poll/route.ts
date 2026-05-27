/**
 * POST /api/outreach/replies/poll
 *
 * Manually triggered reply poll. Checks only known sent Gmail threads.
 * NEVER scans full inbox. NEVER auto-sends anything.
 *
 * Body (optional): { draftIds?: string[] }
 * Returns: PollRepliesResult
 */

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { pollRepliesFromSentThreads } from '@/lib/gmail/replies';
import { classifyReply } from '@/lib/outreach/reply-classifier';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const draftIds: string[] | undefined = body.draftIds;

    // Load Gmail refresh token from OutreachSettings
    const settings = await prisma.outreachSettings.findFirst({
      select: { gmailRefreshToken: true, provider: true },
    });

    if (!settings?.gmailRefreshToken) {
      return NextResponse.json(
        { error: 'Gmail not connected. Please add your Gmail refresh token in Settings.' },
        { status: 400 },
      );
    }

    if (settings.provider !== 'gmail') {
      return NextResponse.json(
        { error: `Reply tracking is only available for Gmail provider. Current provider: ${settings.provider}` },
        { status: 400 },
      );
    }

    // Poll threads — ONLY known sent threads
    const pollResult = await pollRepliesFromSentThreads(settings.gmailRefreshToken, draftIds);

    // Auto-classify any UNKNOWN replies that were just created
    if (pollResult.newReplies > 0) {
      const unclassified = await prisma.outreachReply.findMany({
        where: { classification: 'UNKNOWN' },
        select: { id: true, snippet: true, body: true },
      });

      for (const reply of unclassified) {
        const text = reply.body || reply.snippet || '';
        if (!text) continue;
        const result = classifyReply(text);
        await prisma.outreachReply.update({
          where: { id: reply.id },
          data: {
            classification: result.classification,
            classifiedAt: new Date(),
          },
        });

        // If DO_NOT_CONTACT — update the lead immediately
        if (result.classification === 'DO_NOT_CONTACT') {
          const r = await prisma.outreachReply.findUnique({
            where: { id: reply.id },
            select: { leadId: true },
          });
          if (r) {
            await prisma.lead.update({
              where: { id: r.leadId },
              data: { doNotContact: true, emailStatus: 'do_not_contact' },
            });
          }
        }
      }
    }

    return NextResponse.json({
      ...pollResult,
      message: `Polled ${pollResult.polled} threads. Found ${pollResult.newReplies} new replies.`,
    });
  } catch (error) {
    console.error('[replies/poll]', error);
    return NextResponse.json(
      { error: 'Failed to poll replies' },
      { status: 500 },
    );
  }
}

// GET — returns current unprocessed replies (no polling)
export async function GET() {
  try {
    const replies = await prisma.outreachReply.findMany({
      where: { isProcessed: false },
      orderBy: { receivedAt: 'desc' },
      include: {
        lead: { select: { id: true, businessName: true, email: true, country: true, doNotContact: true } },
        outreachDraft: { select: { id: true, subject: true, sentAt: true } },
      },
    });

    return NextResponse.json({ replies, total: replies.length });
  } catch (error) {
    console.error('[replies/poll GET]', error);
    return NextResponse.json({ error: 'Failed to fetch replies' }, { status: 500 });
  }
}
