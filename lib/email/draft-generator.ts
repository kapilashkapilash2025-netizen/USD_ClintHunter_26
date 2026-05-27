// USD Client Hunter AI — Email Draft Generator
// Builds personalized HTML email drafts with compliance footer

export interface DraftInput {
  businessName: string;
  contactPerson?: string;
  category: string;
  country: string;
  city?: string;
  detectedProblems: string[];
  recommendedService: string;
  estimatedBudgetMin: number;
  estimatedBudgetMax: number;
  pitchAngle: string;
  fromName: string;
  fromWebsite?: string;
  signature: string;
  complianceFooter: string;
}

export interface GeneratedDraft {
  subject: string;
  body: string;     // HTML
  bodyText: string; // Plain text
  isFollowUp: boolean;
  sequence: number;
}

// ── Initial Outreach Email ────────────────────────────────────────────────────
export function generateInitialDraft(input: DraftInput): GeneratedDraft {
  const greeting = input.contactPerson
    ? `Hi ${input.contactPerson.split(' ')[0]}`
    : `Hi there`;
  const problem = input.detectedProblems[0] || 'your digital presence could be improved';
  const problemFormatted = problem.toLowerCase();

  const subject = `Quick idea for ${input.businessName} — ${input.recommendedService}`;

  const bodyText = `${greeting},

I came across ${input.businessName} while researching ${input.category} businesses in ${input.country || input.city || 'your area'}.

I noticed ${problemFormatted}. For a ${input.category} business${input.city ? ` in ${input.city}` : ''}, this likely means missed opportunities every single day.

I specialize in building ${input.recommendedService.toLowerCase()} for businesses like yours.

${input.pitchAngle}.

Estimated investment: $${input.estimatedBudgetMin}–$${input.estimatedBudgetMax} | Typical delivery: 3–7 days

Would you be open to me sending a quick free demo mockup for ${input.businessName}? No commitment needed — just a visual idea.

Best regards,
${input.fromName}
${input.fromWebsite || ''}

${input.complianceFooter}`;

  const body = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1a1a1a; line-height: 1.6;">

  <p style="margin: 0 0 16px;">${greeting},</p>

  <p style="margin: 0 0 16px;">
    I came across <strong>${input.businessName}</strong> while researching
    ${input.category} businesses in ${input.country || input.city || 'your area'}.
  </p>

  <p style="margin: 0 0 16px;">
    I noticed <strong>${problemFormatted}</strong>. For a ${input.category} business
    ${input.city ? `in ${input.city}` : ''}, this likely means missed opportunities every single day.
  </p>

  <p style="margin: 0 0 16px;">
    I specialize in building <strong>${input.recommendedService.toLowerCase()}</strong> for businesses like yours.
  </p>

  <p style="margin: 0 0 16px; color: #2563eb;">
    ${input.pitchAngle}.
  </p>

  <div style="background: #f0f7ff; border-left: 4px solid #2563eb; padding: 12px 16px; margin: 20px 0; border-radius: 0 8px 8px 0;">
    <p style="margin: 0; font-size: 14px;">
      💰 <strong>Estimated investment:</strong> $${input.estimatedBudgetMin}–$${input.estimatedBudgetMax}<br>
      ⚡ <strong>Typical delivery:</strong> 3–7 days
    </p>
  </div>

  <p style="margin: 0 0 16px;">
    Would you be open to me sending a quick <strong>free demo mockup</strong> for ${input.businessName}?
    No commitment needed — just a visual idea of what's possible.
  </p>

  <p style="margin: 0 0 24px;">Best regards,<br>${input.signature}</p>

  <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
  <p style="margin: 0; font-size: 12px; color: #9ca3af;">
    ${input.complianceFooter}
  </p>
</div>`.trim();

  return { subject, body, bodyText, isFollowUp: false, sequence: 1 };
}

// ── Follow-up #1 (Day 2) ──────────────────────────────────────────────────────
export function generateFollowUp1(input: DraftInput): GeneratedDraft {
  const greeting = input.contactPerson
    ? `Hi ${input.contactPerson.split(' ')[0]}`
    : `Hi there`;
  const problem = input.detectedProblems[0] || 'your online presence';

  const subject = `Re: Quick idea for ${input.businessName}`;

  const bodyText = `${greeting},

Just a gentle follow-up to my previous message.

I know running a ${input.category} business keeps you busy — I just wanted to make sure my message didn't get lost.

I've actually started sketching a quick concept for ${input.businessName} based on the ${problem.toLowerCase()} I noticed. It would take 2 minutes to look at.

Would you like me to send it over? Completely free, no strings attached.

Best,
${input.fromName}

${input.complianceFooter}`;

  const body = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1a1a1a; line-height: 1.6;">

  <p style="margin: 0 0 16px;">${greeting},</p>

  <p style="margin: 0 0 16px;">
    Just a gentle follow-up to my previous message.
  </p>

  <p style="margin: 0 0 16px;">
    I know running a ${input.category} business keeps you busy —
    I just wanted to make sure my note didn't get buried.
  </p>

  <p style="margin: 0 0 16px;">
    I've actually started sketching a quick concept for <strong>${input.businessName}</strong>
    based on the <em>${problem.toLowerCase()}</em> I noticed. It would take 2 minutes to look at.
  </p>

  <p style="margin: 0 0 24px;">
    Would you like me to send it over? <strong>Completely free, no strings attached.</strong>
  </p>

  <p style="margin: 0 0 24px;">Best,<br>${input.signature}</p>

  <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
  <p style="margin: 0; font-size: 12px; color: #9ca3af;">
    ${input.complianceFooter}
  </p>
</div>`.trim();

  return { subject, body, bodyText, isFollowUp: true, sequence: 2 };
}

// ── Follow-up #2 (Day 5) ──────────────────────────────────────────────────────
export function generateFollowUp2(input: DraftInput): GeneratedDraft {
  const greeting = input.contactPerson
    ? `Hi ${input.contactPerson.split(' ')[0]}`
    : `Hi there`;

  const subject = `Last note — ${input.businessName} + ${input.recommendedService}`;

  const bodyText = `${greeting},

This is my last message — I don't want to clutter your inbox!

I have a small demo ready for ${input.businessName} showing what a ${input.recommendedService.toLowerCase()} could look like.

If the timing is ever right, feel free to reply and I'll share it instantly.

Either way — wishing ${input.businessName} continued success! 🙌

${input.fromName}

${input.complianceFooter}`;

  const body = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1a1a1a; line-height: 1.6;">

  <p style="margin: 0 0 16px;">${greeting},</p>

  <p style="margin: 0 0 16px;">
    This is my last message — I don't want to clutter your inbox!
  </p>

  <p style="margin: 0 0 16px;">
    I have a small demo ready for <strong>${input.businessName}</strong> showing what a
    <strong>${input.recommendedService.toLowerCase()}</strong> could look like for your business.
  </p>

  <p style="margin: 0 0 16px;">
    If the timing is ever right, feel free to reply and I'll share it instantly.
    No pressure at all.
  </p>

  <p style="margin: 0 0 24px;">
    Either way — wishing <strong>${input.businessName}</strong> continued success! 🙌
  </p>

  <p style="margin: 0 0 24px;">${input.signature}</p>

  <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
  <p style="margin: 0; font-size: 12px; color: #9ca3af;">
    ${input.complianceFooter}
  </p>
</div>`.trim();

  return { subject, body, bodyText, isFollowUp: true, sequence: 3 };
}

// ── Reply classifier (rule-based, AI-upgradeable) ─────────────────────────────
export interface ReplyClassification {
  label: string;
  confidence: number;
  summary: string;
  suggestedAction: string;
}

export function classifyReply(replyBody: string): ReplyClassification {
  const lower = replyBody.toLowerCase();

  // Not interested patterns
  if (/not interested|no thanks|no thank you|please remove|unsubscribe|stop emailing|leave me alone/i.test(lower)) {
    return { label: 'not_interested', confidence: 95, summary: 'Lead is not interested in the offer', suggestedAction: 'mark_not_interested' };
  }

  // Auto-reply patterns
  if (/out of office|automatic reply|auto-reply|i am away|i will be back|vacation/i.test(lower)) {
    return { label: 'auto_reply', confidence: 90, summary: 'Automated out-of-office reply', suggestedAction: 'follow_up_later' };
  }

  // Price/budget questions
  if (/how much|what.{0,20}cost|price|pricing|budget|rate|charge|fee|invoice|quote/i.test(lower)) {
    return { label: 'asked_price', confidence: 88, summary: 'Lead is asking about pricing', suggestedAction: 'prepare_proposal' };
  }

  // Demo request
  if (/demo|mockup|mock.up|sample|example|show me|can i see|portfolio|work|preview/i.test(lower)) {
    return { label: 'asked_demo', confidence: 85, summary: 'Lead wants to see a demo or examples', suggestedAction: 'prepare_demo' };
  }

  // Needs more info
  if (/tell me more|more info|more details|what do you|how does|explain|question|curious/i.test(lower)) {
    return { label: 'needs_info', confidence: 80, summary: 'Lead wants more information before deciding', suggestedAction: 'ask_requirements' };
  }

  // Call / meeting request
  if (/call|meeting|zoom|meet|schedule|chat|talk|discuss|available/i.test(lower)) {
    return { label: 'interested', confidence: 87, summary: 'Lead wants to schedule a call or meeting', suggestedAction: 'schedule_call' };
  }

  // Positive interest
  if (/interested|sounds good|great idea|yes|would love|definitely|let.s do|please send|forward|can you|i.d like/i.test(lower)) {
    return { label: 'interested', confidence: 82, summary: 'Lead expressed positive interest', suggestedAction: 'prepare_proposal' };
  }

  // Later/not now
  if (/later|not now|busy|next month|next year|in a few|come back|reach out again|future/i.test(lower)) {
    return { label: 'later', confidence: 78, summary: 'Lead asked to be contacted later', suggestedAction: 'follow_up_later' };
  }

  // Default: needs review
  return { label: 'needs_info', confidence: 50, summary: 'Reply received — manual review recommended', suggestedAction: 'review_reply' };
}

// ── Build outreach email draft for a lead ─────────────────────────────────────
export function buildEmailBody(
  sequence: number,
  input: DraftInput
): GeneratedDraft {
  switch (sequence) {
    case 1: return generateInitialDraft(input);
    case 2: return generateFollowUp1(input);
    case 3: return generateFollowUp2(input);
    default: return generateInitialDraft(input);
  }
}
