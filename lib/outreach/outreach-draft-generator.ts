/**
 * lib/outreach/outreach-draft-generator.ts
 *
 * Generates personalized outreach drafts asking each business whether they
 * are interested in our services and willing to pay for them.
 *
 * SAFETY RULES (enforced here):
 * - Never auto-send. Drafts are created with approvalStatus = "pending" only.
 * - No guaranteed results, no pressure, no fake claims.
 * - Every draft includes an opt-out line.
 * - Every draft asks the paid-intent question explicitly.
 * - Every draft includes a simple 1/2/3 CTA.
 * - Demo leads are flagged clearly.
 */

// ── Types ──────────────────────────────────────────────────────────────────────

export interface LeadForDraft {
  id: string;
  businessName: string;
  contactPerson?: string | null;
  category: string;
  country: string;
  city?: string | null;
  email?: string | null;
  estimatedBudgetMin?: number | null;
  estimatedBudgetMax?: number | null;
  recommendedService?: string | null;
  detectedProblems?: string | null;   // JSON string []
  leadClassification?: string | null;
  doNotContact: boolean;
  source?: string | null;
  websiteUrl?: string | null;
}

export type OutreachChannel = 'email' | 'whatsapp' | 'linkedin';

export interface OutreachDraftOutput {
  subject: string;
  body: string;           // plain-text (primary content)
  bodyHtml: string;       // HTML wrapper (for email clients)
  channel: OutreachChannel;
  qualityScore: number;   // 0–100
  qualityIssues: string[];
  isDemoLead: boolean;
  skippedReason?: string; // set if draft cannot be generated
  version: number;        // always 1 on first generation
}

// ── Demo lead detection ────────────────────────────────────────────────────────

export function isDemoLead(lead: LeadForDraft): boolean {
  if (!lead.email) return false;
  // Detect seeded/test leads: @example.com, sub.example.com, etc.
  if (/@example\.|\.example\./i.test(lead.email)) return true;
  if (lead.source === 'demo' || lead.source === 'seed') return true;
  return false;
}

// ── Budget formatting ─────────────────────────────────────────────────────────

function formatBudget(min?: number | null, max?: number | null): string {
  if (!min && !max) return '$149–$500';
  if (min && max) return `$${min}–$${max}`;
  if (min) return `$${min}+`;
  if (max) return `up to $${max}`;
  return '$149–$500';
}

// ── Category-specific bullet lists ────────────────────────────────────────────

interface CategoryConfig {
  serviceLabel: string;    // short service description
  bullets: string[];       // 4 specific value propositions
  openingHook: string;     // one-line context specific to category
}

function getCategoryConfig(category: string): CategoryConfig {
  const cat = category.toLowerCase();

  if (/real.?estate|property|realt/i.test(cat)) {
    return {
      serviceLabel: 'a property website and digital lead system',
      openingHook:
        'I work with real estate businesses to help them capture more inquiries online.',
      bullets: [
        'a modern property listing or agency website',
        'a WhatsApp inquiry button so buyers can contact you instantly',
        'a lead capture form to collect serious buyer details',
        'local SEO setup so nearby buyers find you first',
      ],
    };
  }

  if (/restaurant|cafe|bistro|diner|eatery|food|bbq|grill|bar/i.test(cat)) {
    return {
      serviceLabel: 'a restaurant website with online menu and booking',
      openingHook:
        'I help restaurants and food businesses get found online and fill more tables.',
      bullets: [
        'a clean online menu and table booking page',
        'a Google review strategy to build social proof',
        'online ordering or WhatsApp order button setup',
        'local SEO so nearby diners discover you on Google',
      ],
    };
  }

  if (/tuition|tutoring|education|learning|school|academy|coaching centre/i.test(cat)) {
    return {
      serviceLabel: 'a student enrollment landing page and inquiry system',
      openingHook:
        'I help tuition centres and education businesses attract and enroll more students online.',
      bullets: [
        'a clean enrollment or inquiry landing page',
        'a WhatsApp automation flow so parents can ask questions instantly',
        'a course or program listing page showing your subjects and fees',
        'a simple lead capture form for interested parents',
      ],
    };
  }

  if (/hotel|resort|motel|inn|lodge|accommodation|guesthouse/i.test(cat)) {
    return {
      serviceLabel: 'a booking-focused hotel website',
      openingHook:
        'I help hotels and accommodation businesses increase direct bookings online.',
      bullets: [
        'a booking-focused landing page with room showcase',
        'a trust section with reviews and amenities clearly listed',
        'a WhatsApp or direct booking button for instant reservations',
        'local SEO to rank higher on Google for travelers in your area',
      ],
    };
  }

  if (/salon|barber|hair|beauty|nail|spa.*salon/i.test(cat)) {
    return {
      serviceLabel: 'a booking-ready salon website',
      openingHook:
        'I help salons and beauty businesses attract more clients through a strong online presence.',
      bullets: [
        'a professional services page with your price list',
        'an appointment booking system so clients book themselves',
        'an Instagram-style gallery to showcase your work',
        'a Google Business optimization to rank locally',
      ],
    };
  }

  if (/dental|dentist|orthodon|clinic.*tooth|teeth/i.test(cat)) {
    return {
      serviceLabel: 'a dental practice website with appointment booking',
      openingHook:
        'I help dental practices build trust online and make it easy for patients to book.',
      bullets: [
        'a professional clinic website with service descriptions',
        'an appointment booking form to reduce phone calls',
        'a patient trust page with credentials and FAQs',
        'a local SEO setup to rank for nearby dental searches',
      ],
    };
  }

  if (/coach|fitness|trainer|gym|personal.?train|wellness|yoga|pilates/i.test(cat)) {
    return {
      serviceLabel: 'a personal brand website with booking and inquiry flow',
      openingHook:
        'I help coaches and fitness professionals grow their client base online.',
      bullets: [
        'a personal brand landing page that positions you as an expert',
        'an online booking calendar for client sessions',
        'a program or package showcase page with clear pricing',
        'a client inquiry form to filter serious leads',
      ],
    };
  }

  if (/spa|massage|wellness|therapy|relaxation/i.test(cat)) {
    return {
      serviceLabel: 'a premium spa website with booking and local SEO',
      openingHook:
        'I help spas and wellness businesses attract premium clients online.',
      bullets: [
        'a premium services and treatment menu page',
        'an online booking flow to fill your appointment calendar',
        'a local SEO setup to rank higher for nearby searches',
        'a special offers section to drive repeat bookings',
      ],
    };
  }

  // Generic fallback for any other category
  return {
    serviceLabel: 'a professional online presence and lead generation setup',
    openingHook:
      'I help businesses like yours attract more customers through a stronger digital presence.',
    bullets: [
      'a professional website or landing page',
      'a contact and inquiry flow so customers can reach you easily',
      'a service showcase page with clear pricing',
      'local SEO to help nearby customers find you',
    ],
  };
}

// ── Quality validator ─────────────────────────────────────────────────────────

export interface QualityResult {
  score: number;
  issues: string[];
}

export function validateDraftQuality(
  subject: string,
  body: string,
  lead: LeadForDraft,
): QualityResult {
  const issues: string[] = [];
  let score = 0;

  // +20: subject not empty
  if (subject && subject.trim().length >= 5) {
    score += 20;
  } else {
    issues.push('Subject is empty or too short');
  }

  // +15: business name in body
  if (body.toLowerCase().includes(lead.businessName.toLowerCase())) {
    score += 15;
  } else {
    issues.push('Business name not found in body');
  }

  // +15: category or service reference in body
  const catWord = lead.category.split(/\s+/)[0].toLowerCase();
  if (body.toLowerCase().includes(catWord) || body.toLowerCase().includes('business')) {
    score += 15;
  } else {
    issues.push('Category not mentioned in body');
  }

  // +20: paid-intent question (budget or paid solution)
  if (/paid solution|willing to pay|budget|invest|cost|price|\$\d/i.test(body)) {
    score += 20;
  } else {
    issues.push('Paid-intent question missing from body');
  }

  // +20: CTA with numbered options (1/2/3 or yes/maybe/no)
  if (/1\.\s*(yes|interested)|yes.*interested|maybe later|not interested/i.test(body)) {
    score += 20;
  } else {
    issues.push('CTA (1. Yes / 2. Maybe later / 3. Not interested) missing');
  }

  // +10: opt-out line
  if (/not interested.*follow|opt.?out|remove|stop|unsubscribe/i.test(body)) {
    score += 10;
  } else {
    issues.push('Opt-out line missing');
  }

  // Penalty: spammy or over-promising language
  if (/guaranteed|100%|get rich|make money fast|limited time offer|act now/i.test(body)) {
    score -= 20;
    issues.push('Contains spammy or over-promising language');
  }

  return { score: Math.max(0, Math.min(100, score)), issues };
}

// ── Pre-generation safety gates ───────────────────────────────────────────────

export function checkCanGenerate(lead: LeadForDraft): string | null {
  if (!lead.businessName?.trim()) return 'Missing business name';
  if (!lead.email?.trim()) return 'No email address';
  if (!/^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(lead.email)) {
    return `Invalid email format: ${lead.email}`;
  }
  if (lead.doNotContact) return 'Lead is marked Do Not Contact';
  return null;
}

// ── Main generator ────────────────────────────────────────────────────────────

export function generateOutreachDraft(
  lead: LeadForDraft,
  opts: { version?: number; channel?: OutreachChannel; senderName?: string } = {},
): OutreachDraftOutput {
  // Pre-flight gate
  const blockReason = checkCanGenerate(lead);
  if (blockReason) {
    return {
      subject: '',
      body: '',
      bodyHtml: '',
      channel: opts.channel ?? 'email',
      qualityScore: 0,
      qualityIssues: [blockReason],
      isDemoLead: isDemoLead(lead),
      skippedReason: blockReason,
      version: opts.version ?? 1,
    };
  }

  const senderName = opts.senderName ?? process.env.OUTREACH_FROM_NAME ?? 'Your Name';
  const channel: OutreachChannel = opts.channel ?? 'email';
  const version = opts.version ?? 1;
  const demo = isDemoLead(lead);

  const cfg = getCategoryConfig(lead.category);
  const budget = formatBudget(lead.estimatedBudgetMin, lead.estimatedBudgetMax);
  const greeting = lead.contactPerson
    ? `Hi ${lead.contactPerson.split(' ')[0]}`
    : `Hi there`;

  const bulletList = cfg.bullets.map(b => `- ${b}`).join('\n');

  const subject = `Quick idea for ${lead.businessName}`;

  const demoNotice = demo
    ? '\n[DEMO LEAD — This draft is for testing purposes only. Do not send.]\n'
    : '';

  const body = `${demoNotice}${greeting},

I came across ${lead.businessName} and wanted to reach out. ${cfg.openingHook}

For a ${lead.category} business${lead.city ? ` in ${lead.city}` : ''}, I can help with things like:
${bulletList}

Would you be open to a paid solution if the price fits your budget? For a setup like this, typical investment ranges around ${budget}.

If yes, I can prepare a quick demo or a free audit specifically for ${lead.businessName}. You can reply with:
1. Yes, interested
2. Maybe later
3. Not interested

If this is not relevant, just reply "not interested" and I will not follow up.

Thanks,
${senderName}`;

  const bodyHtml = buildHtml(body, demo);

  const { score, issues } = validateDraftQuality(subject, body, lead);

  return {
    subject,
    body,
    bodyHtml,
    channel,
    qualityScore: score,
    qualityIssues: issues,
    isDemoLead: demo,
    version,
  };
}

// ── HTML wrapper ──────────────────────────────────────────────────────────────

function buildHtml(plainText: string, isDemoFlag: boolean): string {
  const escaped = plainText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>\n');

  const demoBanner = isDemoFlag
    ? `<div style="background:#fef3c7;border:1px solid #f59e0b;padding:8px 12px;margin-bottom:16px;border-radius:6px;font-size:12px;color:#92400e;">
        ⚠️ <strong>DEMO LEAD</strong> — This draft is for testing purposes only. Do not send.
      </div>`
    : '';

  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1a1a1a;line-height:1.7;">
  ${demoBanner}
  <div style="white-space:pre-wrap;font-size:15px;">${escaped}</div>
</div>`;
}
