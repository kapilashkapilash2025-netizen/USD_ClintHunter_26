/**
 * lib/gmail/replies.ts
 *
 * Phase 5 – Thread-only Gmail reply polling.
 *
 * SAFETY RULES (enforced here):
 * - NEVER scan the full inbox.
 * - ONLY poll threads whose gmailThreadId is stored in our EmailDraft records.
 * - NEVER auto-send anything. Replies are stored as OutreachReply records only.
 * - Skip messages we already have (dedup by gmailMessageId).
 */

import { google } from 'googleapis';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/utils/prisma';

// ── Gmail OAuth2 client ────────────────────────────────────────────────────

function buildOAuth2Client(refreshToken: string) {
  const oauth2 = new google.auth.OAuth2(
    process.env.GMAIL_CLIENT_ID,
    process.env.GMAIL_CLIENT_SECRET,
    process.env.GMAIL_REDIRECT_URI,
  );
  oauth2.setCredentials({ refresh_token: refreshToken });
  return oauth2;
}

// ── Types ──────────────────────────────────────────────────────────────────

export interface GmailReplyMessage {
  gmailMessageId: string;
  gmailThreadId: string;
  fromEmail: string;
  fromName: string;
  subject: string;
  snippet: string;
  body: string;
  receivedAt: Date;
}

export interface PollRepliesResult {
  polled: number;          // number of threads checked
  newReplies: number;      // new OutreachReply records created
  skipped: number;         // already-seen messages skipped
  errors: string[];        // non-fatal errors per thread
}

// ── Main polling function ──────────────────────────────────────────────────

/**
 * Polls ONLY the Gmail threads we have sent emails through.
 * Each thread is looked up by its gmailThreadId stored in EmailDraft.
 * New replies are inserted as OutreachReply records linked to the draft.
 *
 * @param refreshToken   Gmail OAuth refresh token from OutreachSettings
 * @param draftIds       Optional: limit polling to specific EmailDraft IDs
 */
export async function pollRepliesFromSentThreads(
  refreshToken: string,
  draftIds?: string[],
): Promise<PollRepliesResult> {
  const result: PollRepliesResult = { polled: 0, newReplies: 0, skipped: 0, errors: [] };

  // 1. Fetch sent email drafts that have a gmailThreadId
  const where: Prisma.EmailDraftWhereInput = {
    approvalStatus: 'sent',
    gmailThreadId: { not: null },
  };
  if (draftIds?.length) {
    where.id = { in: draftIds };
  }

  const sentDrafts = await prisma.emailDraft.findMany({
    where,
    select: {
      id: true,
      leadId: true,
      gmailThreadId: true,
      messageId: true,
      lead: { select: { email: true } },
    },
  });

  if (!sentDrafts.length) {
    return result;
  }

  // 2. Build Gmail client
  const auth = buildOAuth2Client(refreshToken);
  const gmail = google.gmail({ version: 'v1', auth });

  // 3. For each sent draft, fetch its thread and look for reply messages
  for (const draft of sentDrafts) {
    if (!draft.gmailThreadId) continue;
    result.polled++;

    try {
      const threadResp = await gmail.users.threads.get({
        userId: 'me',
        id: draft.gmailThreadId,
        format: 'full',
      });

      const messages = threadResp.data.messages ?? [];

      for (const msg of messages) {
        const msgId = msg.id;
        if (!msgId) continue;

        // Skip the original sent message (our own outgoing message)
        if (msgId === draft.messageId) continue;

        // Dedup — skip if already stored
        const existing = await prisma.outreachReply.findFirst({
          where: { gmailMessageId: msgId },
          select: { id: true },
        });
        if (existing) {
          result.skipped++;
          continue;
        }

        // Parse message headers
        const headers = msg.payload?.headers ?? [];
        const getHeader = (name: string) =>
          headers.find((h: { name?: string | null; value?: string | null }) =>
            h.name?.toLowerCase() === name.toLowerCase()
          )?.value ?? '';

        const fromRaw = getHeader('From');
        const { email: fromEmail, name: fromName } = parseFrom(fromRaw);
        const subject = getHeader('Subject');

        // Skip messages from our own address (to avoid storing sent messages)
        const ourEmail = draft.lead?.email ?? '';
        // Only store replies FROM the lead's email address or unknown senders
        // (not replies from ourselves)
        const settings = await prisma.outreachSettings.findFirst({
          select: { fromEmail: true },
        });
        const ourFromEmail = settings?.fromEmail ?? '';
        if (ourFromEmail && fromEmail.toLowerCase() === ourFromEmail.toLowerCase()) {
          result.skipped++;
          continue;
        }

        const snippet = msg.snippet ?? '';
        const body = extractBody(msg.payload);
        const receivedAt = msg.internalDate
          ? new Date(parseInt(msg.internalDate, 10))
          : new Date();

        // Store OutreachReply
        await prisma.outreachReply.create({
          data: {
            outreachDraftId: draft.id,
            leadId: draft.leadId,
            gmailMessageId: msgId,
            gmailThreadId: draft.gmailThreadId,
            fromEmail,
            fromName,
            subject,
            snippet,
            body,
            receivedAt,
            classification: 'UNKNOWN',
          },
        });

        result.newReplies++;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      result.errors.push(`Thread ${draft.gmailThreadId}: ${msg}`);
    }
  }

  return result;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function parseFrom(raw: string): { email: string; name: string } {
  // Formats: "Name <email@example.com>" or "email@example.com"
  const match = raw.match(/^(.*?)\s*<([^>]+)>/);
  if (match) {
    return {
      name: match[1].trim().replace(/^"|"$/g, ''),
      email: match[2].trim().toLowerCase(),
    };
  }
  return { name: '', email: raw.trim().toLowerCase() };
}

function extractBody(payload: Parameters<typeof extractPart>[0]): string {
  if (!payload) return '';
  // Try text/plain first, then text/html
  return extractPart(payload, 'text/plain') || extractPart(payload, 'text/html') || '';
}

function extractPart(
  payload: { mimeType?: string | null; body?: { data?: string | null } | null; parts?: unknown[] | null } | null | undefined,
  mimeType: string,
): string {
  if (!payload) return '';
  if (payload.mimeType === mimeType) {
    const data = payload.body?.data;
    if (data) return Buffer.from(data, 'base64url').toString('utf-8');
  }
  if (payload.parts) {
    for (const part of payload.parts) {
      const found = extractPart(
        part as Parameters<typeof extractPart>[0],
        mimeType,
      );
      if (found) return found;
    }
  }
  return '';
}
