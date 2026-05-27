import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { sendEmail, EmailPayload } from '@/lib/email/provider';
import { runSafetyChecks } from '@/lib/email/safety-checks';

// POST — send an approved draft
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { draftId } = body as { draftId: string };

    if (!draftId) {
      return NextResponse.json({ error: 'draftId is required' }, { status: 400 });
    }

    // Load draft + lead
    const draft = await prisma.emailDraft.findUnique({
      where: { id: draftId },
      include: { lead: true },
    });

    if (!draft) {
      return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
    }

    if (draft.approvalStatus !== 'approved') {
      return NextResponse.json(
        { error: `Draft must be approved before sending. Current status: ${draft.approvalStatus}` },
        { status: 409 }
      );
    }

    if (!draft.lead.email) {
      return NextResponse.json({ error: 'Lead has no email address' }, { status: 422 });
    }

    // Load outreach settings
    const settings = await prisma.outreachSettings.findFirst();
    if (!settings?.fromEmail) {
      return NextResponse.json(
        { error: 'From email not configured. Go to Settings → Email to set up your outreach details.' },
        { status: 422 }
      );
    }

    // Final safety check before send (catches edge cases like limit reached mid-session)
    const finalChecks = await runSafetyChecks(
      draft.leadId,
      draft.body,
      draft.subject,
      { dailySendLimit: settings.dailySendLimit || 20 }
    );

    if (!finalChecks.allPass) {
      return NextResponse.json({
        error: 'Safety checks failed',
        failReasons: finalChecks.failReasons,
      }, { status: 422 });
    }

    // Build payload
    const payload: EmailPayload = {
      to: draft.lead.email,
      toName: draft.lead.contactPerson || draft.lead.businessName,
      subject: draft.subject,
      body: draft.body,
      bodyText: draft.bodyText || undefined,
      fromEmail: settings.fromEmail,
      fromName: settings.fromName || 'Your Name',
      replyTo: settings.replyToEmail || settings.fromEmail,
    };

    const provider = (settings.provider || 'resend') as 'resend' | 'sendgrid' | 'mailgun' | 'gmail';

    // Send the email
    const result = await sendEmail(payload, provider, settings.apiKey || undefined);

    if (!result.success) {
      // Mark as failed
      await prisma.emailDraft.update({
        where: { id: draftId },
        data: {
          approvalStatus: 'failed',
          providerResponse: JSON.stringify({ error: result.error, provider: result.provider }),
        },
      });

      return NextResponse.json({
        success: false,
        error: result.error,
        provider: result.provider,
      }, { status: 502 });
    }

    // Mark draft as sent
    const now = new Date();
    await prisma.emailDraft.update({
      where: { id: draftId },
      data: {
        approvalStatus: 'sent',
        sentAt: now,
        sentVia: result.provider,
        messageId: result.messageId || null,
        gmailThreadId: result.threadId || null,
        providerResponse: JSON.stringify({ messageId: result.messageId, provider: result.provider }),
      },
    });

    // Schedule follow-up tasks if this is the initial email
    const followUpDueAt = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000); // day 2
    const followUp2DueAt = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000); // day 5

    if (draft.sequence === 1) {
      await prisma.followUpTask.create({
        data: {
          leadId: draft.leadId,
          taskType: 'send_followup',
          title: `Follow-up #1 for ${draft.lead.businessName}`,
          description: 'Send follow-up email if no reply received',
          dueDate: followUpDueAt,
          priority: 'medium',
          linkedDraftId: draftId,
        },
      });
    }

    // Update lead
    await prisma.lead.update({
      where: { id: draft.leadId },
      data: {
        emailStatus: 'sent',
        lastEmailSentAt: now,
        lastContactedAt: now,
        followUpDueAt: draft.sequence === 1 ? followUpDueAt : null,
      },
    });

    // Log activity
    await prisma.activity.create({
      data: {
        leadId: draft.leadId,
        type: 'email_sent',
        content: `Email sent via ${result.provider}: "${draft.subject}" (sequence ${draft.sequence})`,
      },
    });

    // Update daily outreach report
    const today = now.toISOString().split('T')[0];
    await prisma.dailyOutreachReport.upsert({
      where: { date: today },
      create: {
        date: today,
        emailsSent: 1,
        potentialRevenue: draft.lead.estimatedBudgetMin || 0,
      },
      update: {
        emailsSent: { increment: 1 },
        potentialRevenue: { increment: draft.lead.estimatedBudgetMin || 0 },
      },
    });

    return NextResponse.json({
      success: true,
      messageId: result.messageId,
      provider: result.provider,
      sentAt: now,
    });
  } catch (error) {
    console.error('POST /api/outreach/send error:', error);
    return NextResponse.json({ error: 'Failed to send email' }, { status: 500 });
  }
}
