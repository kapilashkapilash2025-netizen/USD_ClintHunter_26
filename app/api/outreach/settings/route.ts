import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';

// GET — fetch outreach settings (creates defaults if none exist)
export async function GET() {
  try {
    let settings = await prisma.outreachSettings.findFirst();

    if (!settings) {
      settings = await prisma.outreachSettings.create({
        data: {
          provider: 'resend',
          dailySendLimit: 20,
          minGapMinutes: 5,
          sendBetween: '09:00-18:00',
          complianceFooter: "If this is not relevant, please reply 'not interested' and I won't follow up.",
          unsubscribeText: "Reply 'unsubscribe' to be removed from my list.",
        },
      });
    }

    // Never return the raw API key — mask it
    const safeSettings = {
      ...settings,
      apiKey: settings.apiKey ? `${settings.apiKey.slice(0, 6)}${'*'.repeat(16)}` : null,
      gmailRefreshToken: settings.gmailRefreshToken ? '***configured***' : null,
    };

    return NextResponse.json({ settings: safeSettings });
  } catch (error) {
    console.error('GET /api/outreach/settings error:', error);
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

// PUT — update outreach settings
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      provider, apiKey, gmailRefreshToken,
      fromEmail, fromName, replyToEmail, emailSignature,
      dailySendLimit, minGapMinutes, sendBetween,
      complianceFooter, unsubscribeText,
    } = body;

    const existing = await prisma.outreachSettings.findFirst();

    const data: Record<string, unknown> = {};
    if (provider !== undefined) data.provider = provider;
    // Only update API key if a new one is provided (not masked)
    if (apiKey && !apiKey.includes('*')) data.apiKey = apiKey;
    if (gmailRefreshToken && gmailRefreshToken !== '***configured***') data.gmailRefreshToken = gmailRefreshToken;
    if (fromEmail !== undefined) data.fromEmail = fromEmail;
    if (fromName !== undefined) data.fromName = fromName;
    if (replyToEmail !== undefined) data.replyToEmail = replyToEmail;
    if (emailSignature !== undefined) data.emailSignature = emailSignature;
    if (dailySendLimit !== undefined) data.dailySendLimit = parseInt(dailySendLimit);
    if (minGapMinutes !== undefined) data.minGapMinutes = parseInt(minGapMinutes);
    if (sendBetween !== undefined) data.sendBetween = sendBetween;
    if (complianceFooter !== undefined) data.complianceFooter = complianceFooter;
    if (unsubscribeText !== undefined) data.unsubscribeText = unsubscribeText;

    let settings;
    if (existing) {
      settings = await prisma.outreachSettings.update({
        where: { id: existing.id },
        data,
      });
    } else {
      settings = await prisma.outreachSettings.create({ data: data as Parameters<typeof prisma.outreachSettings.create>[0]['data'] });
    }

    // Return masked version
    const safeSettings = {
      ...settings,
      apiKey: settings.apiKey ? `${settings.apiKey.slice(0, 6)}${'*'.repeat(16)}` : null,
      gmailRefreshToken: settings.gmailRefreshToken ? '***configured***' : null,
    };

    return NextResponse.json({ settings: safeSettings });
  } catch (error) {
    console.error('PUT /api/outreach/settings error:', error);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
