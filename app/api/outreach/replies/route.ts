import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { classifyReply } from '@/lib/email/draft-generator';

// GET — list replies (optionally filtered)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const processed = searchParams.get('processed');
    const classification = searchParams.get('classification') || undefined;
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const where: Record<string, unknown> = {};
    if (processed === 'false') where.isProcessed = false;
    if (processed === 'true') where.isProcessed = true;
    if (classification) where.classification = classification;

    const [replies, total] = await Promise.all([
      prisma.emailReply.findMany({
        where,
        include: {
          lead: {
            select: {
              id: true, businessName: true, contactPerson: true,
              category: true, country: true, email: true,
              leadScore: true, leadClassification: true,
            },
          },
        },
        orderBy: [{ receivedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.emailReply.count({ where }),
    ]);

    return NextResponse.json({ replies, total, page, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    console.error('GET /api/outreach/replies error:', error);
    return NextResponse.json({ error: 'Failed to fetch replies' }, { status: 500 });
  }
}

// POST — log an inbound reply + classify it + create follow-up task
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      leadId, draftId, fromEmail, fromName, subject, replyBody,
      gmailMessageId, gmailThreadId,
    } = body as {
      leadId: string;
      draftId?: string;
      fromEmail?: string;
      fromName?: string;
      subject?: string;
      replyBody: string;
      gmailMessageId?: string;
      gmailThreadId?: string;
    };

    if (!leadId || !replyBody) {
      return NextResponse.json({ error: 'leadId and replyBody are required' }, { status: 400 });
    }

    // Classify the reply
    const classification = classifyReply(replyBody);

    // Create reply record
    const reply = await prisma.emailReply.create({
      data: {
        leadId,
        draftId: draftId || null,
        fromEmail: fromEmail || null,
        fromName: fromName || null,
        subject: subject || null,
        body: replyBody,
        classification: classification.label,
        classificationConfidence: classification.confidence,
        summary: classification.summary,
        gmailMessageId: gmailMessageId || null,
        gmailThreadId: gmailThreadId || null,
      },
    });

    // Map classification to lead status
    const classificationToStatus: Record<string, string> = {
      not_interested: 'not_interested',
      interested: 'interested',
      asked_price: 'interested',
      asked_demo: 'interested',
      needs_info: 'replied',
      auto_reply: 'sent',
      later: 'replied',
    };
    const emailStatus = classificationToStatus[classification.label] || 'replied';

    // Update lead
    await prisma.lead.update({
      where: { id: leadId },
      data: {
        emailStatus,
        replyStatus: classification.label,
        replySummary: classification.summary,
        doNotContact: classification.label === 'not_interested',
        interestedLevel: ['interested', 'asked_price', 'asked_demo'].includes(classification.label)
          ? 'high'
          : classification.label === 'needs_info'
            ? 'medium'
            : undefined,
      },
    });

    // Create a follow-up task based on suggested action
    const taskTypeMap: Record<string, string> = {
      prepare_proposal: 'prepare_proposal',
      prepare_demo: 'prepare_demo',
      ask_requirements: 'ask_requirements',
      schedule_call: 'schedule_call',
      mark_not_interested: 'mark_won', // handled above via doNotContact
      follow_up_later: 'send_followup',
      review_reply: 'review_reply',
    };

    const taskType = taskTypeMap[classification.suggestedAction] || 'review_reply';

    const taskTitles: Record<string, string> = {
      prepare_proposal: 'Prepare and send proposal',
      prepare_demo: 'Create and send demo mockup',
      ask_requirements: 'Reply with clarifying questions',
      schedule_call: 'Schedule discovery call',
      send_followup: 'Follow up when they are ready',
      review_reply: 'Review this reply manually',
    };

    if (classification.label !== 'not_interested' && classification.label !== 'auto_reply') {
      const lead = await prisma.lead.findUnique({
        where: { id: leadId },
        select: { businessName: true },
      });

      await prisma.followUpTask.create({
        data: {
          leadId,
          taskType,
          title: `${taskTitles[taskType] || 'Review reply'} — ${lead?.businessName}`,
          description: classification.summary,
          priority: ['interested', 'asked_price', 'asked_demo', 'schedule_call'].includes(classification.label)
            ? 'high'
            : 'medium',
          linkedDraftId: draftId || null,
        },
      });
    }

    // Log activity
    await prisma.activity.create({
      data: {
        leadId,
        type: 'email_reply',
        content: `Reply received: ${classification.label} (${classification.confidence}% confidence) — ${classification.summary}`,
      },
    });

    // Update daily report
    const today = new Date().toISOString().split('T')[0];
    await prisma.dailyOutreachReport.upsert({
      where: { date: today },
      create: {
        date: today,
        repliesReceived: 1,
        interestedReplies: ['interested', 'asked_price', 'asked_demo'].includes(classification.label) ? 1 : 0,
        notInterested: classification.label === 'not_interested' ? 1 : 0,
      },
      update: {
        repliesReceived: { increment: 1 },
        interestedReplies: ['interested', 'asked_price', 'asked_demo'].includes(classification.label)
          ? { increment: 1 } : undefined,
        notInterested: classification.label === 'not_interested' ? { increment: 1 } : undefined,
      },
    });

    return NextResponse.json({ reply, classification });
  } catch (error) {
    console.error('POST /api/outreach/replies error:', error);
    return NextResponse.json({ error: 'Failed to log reply' }, { status: 500 });
  }
}
