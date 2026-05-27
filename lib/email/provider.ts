// USD Client Hunter AI — Email Provider Abstraction
// Supports: Resend, SendGrid, Mailgun, Gmail API
// All sends require manual approval — no auto-sending

export interface EmailPayload {
  to: string;
  toName?: string;
  subject: string;
  body: string;         // HTML
  bodyText?: string;    // Plain text fallback
  replyTo?: string;
  fromEmail: string;
  fromName: string;
  headers?: Record<string, string>;
}

export interface SendResult {
  success: boolean;
  messageId?: string;
  threadId?: string;
  error?: string;
  provider: string;
  timestamp: Date;
}

// ─── Resend ──────────────────────────────────────────────────────────────────
async function sendViaResend(payload: EmailPayload, apiKey: string): Promise<SendResult> {
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${payload.fromName} <${payload.fromEmail}>`,
        to: payload.toName ? [`${payload.toName} <${payload.to}>`] : [payload.to],
        subject: payload.subject,
        html: payload.body,
        text: payload.bodyText || stripHtml(payload.body),
        reply_to: payload.replyTo || payload.fromEmail,
        headers: payload.headers || {},
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      return { success: false, error: (err as { message: string }).message, provider: 'resend', timestamp: new Date() };
    }
    const data = await res.json() as { id: string };
    return { success: true, messageId: data.id, provider: 'resend', timestamp: new Date() };
  } catch (e: unknown) {
    return { success: false, error: String(e), provider: 'resend', timestamp: new Date() };
  }
}

// ─── SendGrid ────────────────────────────────────────────────────────────────
async function sendViaSendGrid(payload: EmailPayload, apiKey: string): Promise<SendResult> {
  try {
    const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{
          to: [{ email: payload.to, name: payload.toName || '' }],
        }],
        from: { email: payload.fromEmail, name: payload.fromName },
        reply_to: { email: payload.replyTo || payload.fromEmail },
        subject: payload.subject,
        content: [
          { type: 'text/plain', value: payload.bodyText || stripHtml(payload.body) },
          { type: 'text/html', value: payload.body },
        ],
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ errors: [{ message: res.statusText }] })) as { errors?: { message: string }[] };
      return { success: false, error: err.errors?.[0]?.message || res.statusText, provider: 'sendgrid', timestamp: new Date() };
    }
    const messageId = res.headers.get('X-Message-Id') || undefined;
    return { success: true, messageId, provider: 'sendgrid', timestamp: new Date() };
  } catch (e: unknown) {
    return { success: false, error: String(e), provider: 'sendgrid', timestamp: new Date() };
  }
}

// ─── Mailgun ──────────────────────────────────────────────────────────────────
async function sendViaMailgun(payload: EmailPayload, apiKey: string, domain?: string): Promise<SendResult> {
  try {
    const mg_domain = domain || process.env.MAILGUN_DOMAIN || '';
    if (!mg_domain) return { success: false, error: 'MAILGUN_DOMAIN not set', provider: 'mailgun', timestamp: new Date() };

    const formData = new FormData();
    formData.append('from', `${payload.fromName} <${payload.fromEmail}>`);
    formData.append('to', payload.to);
    formData.append('subject', payload.subject);
    formData.append('html', payload.body);
    formData.append('text', payload.bodyText || stripHtml(payload.body));
    if (payload.replyTo) formData.append('h:Reply-To', payload.replyTo);

    const credentials = Buffer.from(`api:${apiKey}`).toString('base64');
    const res = await fetch(`https://api.mailgun.net/v3/${mg_domain}/messages`, {
      method: 'POST',
      headers: { Authorization: `Basic ${credentials}` },
      body: formData,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText })) as { message: string };
      return { success: false, error: err.message, provider: 'mailgun', timestamp: new Date() };
    }
    const data = await res.json() as { id: string };
    return { success: true, messageId: data.id, provider: 'mailgun', timestamp: new Date() };
  } catch (e: unknown) {
    return { success: false, error: String(e), provider: 'mailgun', timestamp: new Date() };
  }
}

// ─── Gmail (OAuth2) ───────────────────────────────────────────────────────────
// Requires: GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN in .env
async function sendViaGmail(payload: EmailPayload): Promise<SendResult> {
  try {
    const clientId = process.env.GMAIL_CLIENT_ID;
    const clientSecret = process.env.GMAIL_CLIENT_SECRET;
    const refreshToken = process.env.GMAIL_REFRESH_TOKEN;

    if (!clientId || !clientSecret || !refreshToken) {
      return { success: false, error: 'Gmail credentials not configured in .env', provider: 'gmail', timestamp: new Date() };
    }

    // Get fresh access token
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    if (!tokenRes.ok) {
      return { success: false, error: 'Failed to refresh Gmail token', provider: 'gmail', timestamp: new Date() };
    }
    const tokenData = await tokenRes.json() as { access_token: string };
    const accessToken = tokenData.access_token;

    // Build RFC 2822 email
    const emailLines = [
      `From: ${payload.fromName} <${payload.fromEmail}>`,
      `To: ${payload.toName ? `${payload.toName} <${payload.to}>` : payload.to}`,
      `Subject: ${payload.subject}`,
      `Reply-To: ${payload.replyTo || payload.fromEmail}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=UTF-8',
      '',
      payload.body,
    ];
    const raw = Buffer.from(emailLines.join('\r\n')).toString('base64url');

    const sendRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    });

    if (!sendRes.ok) {
      const err = await sendRes.json().catch(() => ({ error: { message: sendRes.statusText } })) as { error?: { message: string } };
      return { success: false, error: err.error?.message || sendRes.statusText, provider: 'gmail', timestamp: new Date() };
    }
    const data = await sendRes.json() as { id: string; threadId: string };
    return { success: true, messageId: data.id, threadId: data.threadId, provider: 'gmail', timestamp: new Date() };
  } catch (e: unknown) {
    return { success: false, error: String(e), provider: 'gmail', timestamp: new Date() };
  }
}

// ─── Main dispatcher ──────────────────────────────────────────────────────────
export async function sendEmail(
  payload: EmailPayload,
  provider: 'resend' | 'sendgrid' | 'mailgun' | 'gmail',
  apiKey?: string
): Promise<SendResult> {
  switch (provider) {
    case 'resend':
      return sendViaResend(payload, apiKey || process.env.RESEND_API_KEY || '');
    case 'sendgrid':
      return sendViaSendGrid(payload, apiKey || process.env.SENDGRID_API_KEY || '');
    case 'mailgun':
      return sendViaMailgun(payload, apiKey || process.env.MAILGUN_API_KEY || '');
    case 'gmail':
      return sendViaGmail(payload);
    default:
      return { success: false, error: `Unknown provider: ${provider}`, provider, timestamp: new Date() };
  }
}

// ─── Helper ───────────────────────────────────────────────────────────────────
export function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
