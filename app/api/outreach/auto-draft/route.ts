/**
 * POST /api/outreach/auto-draft
 *
 * Smart auto-draft engine (Phase 6):
 * 1. Scores every analyzed lead: needsService (YES/MAYBE/NO) + canPayUSD (HIGH/MEDIUM/LOW)
 * 2. Applies strict safety gates before creating any draft
 * 3. Validates draft quality before saving
 * 4. Returns full assessment summary for the dashboard
 *
 * GET /api/outreach/auto-draft
 * Returns the full lead assessment (no drafts generated).
 *
 * SAFETY RULES ENFORCED:
 * - Leads with missing or invalid email are SKIPPED
 * - Leads marked doNotContact are SKIPPED
 * - Leads with classification DO_NOT_CONTACT are SKIPPED
 * - Leads with missing business name are SKIPPED
 * - Leads that already have a draft (pending/approved/sent) are SKIPPED
 * - Leads contacted within the last 7 days are SKIPPED
 * - Draft subject must be non-empty
 * - Draft body must include business name, a problem, the service, and a CTA
 * - No emails are sent automatically — all drafts are created as PENDING
 */

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { buildEmailBody, DraftInput, GeneratedDraft } from '@/lib/email/draft-generator';
import { runSafetyChecks } from '@/lib/email/safety-checks';

// ── Email validation ───────────────────────────────────────────────────────────

const EMAIL_REGEX = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;

function isValidEmail(email: string | null | undefined): boolean {
  if (!email || email.trim().length === 0) return false;
  return EMAIL_REGEX.test(email.trim());
}

// ── Need / Pay scoring ─────────────────────────────────────────────────────────

/**
 * Does this business NEED a website / SEO / digital service?
 */
function scoreNeed(lead: {
  hasWebsite: boolean;
  websiteQuality: string | null;
  mobileFriendly: boolean | null;
  hasBookingSystem: boolean;
  hasWhatsAppButton: boolean;
  hasContactForm: boolean;
  hasClearCTA: boolean;
  hasOldDesign: boolean;
  urgencyScore: number;
  leadScore: number;
  detectedProblems: string | null;
}): { score: 'YES' | 'MAYBE' | 'NO'; reason: string } {
  const problems: string[] = (() => {
    try { return JSON.parse(lead.detectedProblems || '[]'); } catch { return []; }
  })();

  if (!lead.hasWebsite) return { score: 'YES', reason: 'No website at all' };
  if (lead.websiteQuality === 'very_poor' || lead.websiteQuality === 'poor') {
    return { score: 'YES', reason: 'Poor quality website' };
  }
  if (lead.hasOldDesign) return { score: 'YES', reason: 'Outdated website design' };
  if (!lead.mobileFriendly) return { score: 'YES', reason: 'Website not mobile-friendly' };
  if (problems.length >= 3) return { score: 'YES', reason: `${problems.length} problems detected` };
  if (lead.urgencyScore >= 70) return { score: 'YES', reason: 'High urgency score' };

  if (!lead.hasBookingSystem || !lead.hasWhatsAppButton || !lead.hasContactForm || !lead.hasClearCTA) {
    return { score: 'MAYBE', reason: 'Missing key conversion features' };
  }
  if (lead.leadScore >= 60) return { score: 'MAYBE', reason: 'Good lead score, room for improvement' };

  return { score: 'NO', reason: 'Website appears adequate' };
}

/**
 * Can this business PAY in USD?
 */
function scoreCanPay(lead: {
  country: string;
  category: string;
  usdPotentialScore: number;
  estimatedBudgetMin: number | null;
  estimatedBudgetMax: number | null;
}): { score: 'HIGH' | 'MEDIUM' | 'LOW'; reason: string; budgetRange: string } {
  const HIGH_USD_COUNTRIES = ['usa', 'united states', 'uk', 'united kingdom', 'canada', 'australia',
    'uae', 'dubai', 'singapore', 'norway', 'sweden', 'switzerland', 'germany', 'netherlands',
    'new zealand', 'ireland', 'denmark', 'finland'];
  const MEDIUM_USD_COUNTRIES = ['india', 'malaysia', 'thailand', 'south africa', 'brazil',
    'mexico', 'philippines', 'indonesia', 'turkey', 'saudi arabia', 'qatar', 'kuwait'];

  const countryLower = lead.country.toLowerCase();
  const budgetMin = lead.estimatedBudgetMin || 149;
  const budgetMax = lead.estimatedBudgetMax || 500;
  const budgetRange = `$${budgetMin}–$${budgetMax}`;

  if (lead.usdPotentialScore >= 80) {
    return { score: 'HIGH', reason: 'High USD potential score', budgetRange };
  }
  if (HIGH_USD_COUNTRIES.some(c => countryLower.includes(c))) {
    return { score: 'HIGH', reason: `${lead.country} — strong USD market`, budgetRange };
  }
  if (MEDIUM_USD_COUNTRIES.some(c => countryLower.includes(c))) {
    const isHighValueCategory = ['dental', 'hotel', 'real estate', 'lawyer', 'medical', 'clinic'].some(
      c => lead.category.toLowerCase().includes(c)
    );
    return {
      score: isHighValueCategory ? 'HIGH' : 'MEDIUM',
      reason: `${lead.country} — ${isHighValueCategory ? 'premium category' : 'medium USD market'}`,
      budgetRange,
    };
  }
  if (lead.usdPotentialScore >= 50) {
    return { score: 'MEDIUM', reason: 'Moderate USD potential', budgetRange };
  }
  return { score: 'LOW', reason: 'Lower USD market potential', budgetRange };
}

// ── Draft quality validation ───────────────────────────────────────────────────

interface QualityResult {
  valid: boolean;
  reasons: string[];
}

function validateDraftQuality(draft: GeneratedDraft, input: DraftInput): QualityResult {
  const reasons: string[] = [];
  const bodyText = draft.bodyText || '';
  const bodyLower = bodyText.toLowerCase();
  const nameLower = input.businessName.toLowerCase();

  // 1. Subject must exist
  if (!draft.subject || draft.subject.trim().length < 5) {
    reasons.push('Subject is empty or too short');
  }

  // 2. Body must have substance
  if (!draft.body || draft.body.trim().length < 100) {
    reasons.push('Body is empty or too short');
  }

  // 3. Body must include business name
  if (nameLower && !bodyLower.includes(nameLower)) {
    reasons.push(`Body does not include business name "${input.businessName}"`);
  }

  // 4. Body must reference a detected problem
  if (input.detectedProblems.length > 0) {
    const hasProblem = input.detectedProblems.some(p =>
      p.length > 0 && bodyLower.includes(p.toLowerCase().slice(0, Math.min(p.length, 15)))
    );
    if (!hasProblem) {
      reasons.push('Body does not reference any of the detected problems');
    }
  }

  // 5. Body must mention the recommended service (check first word)
  const serviceFirstWord = input.recommendedService.toLowerCase().split(/[\s+]/)[0];
  if (serviceFirstWord && serviceFirstWord.length > 3 && !bodyLower.includes(serviceFirstWord)) {
    reasons.push('Body does not mention the recommended service');
  }

  // 6. Body must contain a soft call-to-action
  const hasCTA = /demo|mockup|free|no commitment|send it|reply|can i send|would you be open|feel free/i
    .test(bodyText);
  if (!hasCTA) {
    reasons.push('Body lacks a soft call-to-action');
  }

  return { valid: reasons.length === 0, reasons };
}

// ── Pre-draft safety gates ─────────────────────────────────────────────────────

interface GateResult {
  blocked: boolean;
  reason: string;
}

function runPreDraftGates(lead: {
  businessName: string;
  email: string | null;
  doNotContact: boolean;
  leadClassification: string | null;
}): GateResult {
  if (!lead.businessName || lead.businessName.trim().length === 0) {
    return { blocked: true, reason: 'Missing business name' };
  }
  if (!lead.email) {
    return { blocked: true, reason: 'No email address' };
  }
  if (!isValidEmail(lead.email)) {
    return { blocked: true, reason: `Invalid email format: ${lead.email}` };
  }
  if (lead.doNotContact) {
    return { blocked: true, reason: 'Lead is marked Do Not Contact' };
  }
  if (lead.leadClassification === 'DO_NOT_CONTACT') {
    return { blocked: true, reason: 'Lead classification is DO_NOT_CONTACT' };
  }
  return { blocked: false, reason: '' };
}

// ── GET — return full assessment for all analyzed leads ───────────────────────

export async function GET() {
  try {
    const leads = await prisma.lead.findMany({
      where: {
        isArchived: false,
        doNotContact: false,
        leadScore: { gt: 0 },
      },
      orderBy: [{ leadScore: 'desc' }],
      select: {
        id: true, businessName: true, contactPerson: true,
        category: true, country: true, email: true,
        leadScore: true, usdPotentialScore: true, urgencyScore: true,
        leadClassification: true, emailStatus: true, doNotContact: true,
        hasWebsite: true, websiteQuality: true, mobileFriendly: true,
        hasBookingSystem: true, hasWhatsAppButton: true, hasContactForm: true,
        hasClearCTA: true, hasOldDesign: true, detectedProblems: true,
        estimatedBudgetMin: true, estimatedBudgetMax: true,
        recommendedService: true, whyTheyNeedHelp: true,
        emailDrafts: {
          select: { id: true, approvalStatus: true, sentAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    const leadIds = leads.map(l => l.id);

    // Reply counts (graceful — OutreachReply may not be migrated yet)
    let repliesTotal = 0;
    let interestedReplies = 0;
    try {
      const pr = prisma as unknown as Record<string, { count: (q: unknown) => Promise<number> }>;
      if (pr.outreachReply) {
        [repliesTotal, interestedReplies] = await Promise.all([
          pr.outreachReply.count({ where: { leadId: { in: leadIds } } }),
          pr.outreachReply.count({
            where: {
              leadId: { in: leadIds },
              classification: { in: ['INTERESTED', 'ASKED_QUESTION', 'asked_price', 'asked_demo'] },
            },
          }),
        ]);
      }
    } catch {
      // table not yet migrated — use 0
    }

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const assessed = leads.map(lead => {
      const need = scoreNeed(lead);
      const pay = scoreCanPay(lead);

      const drafts = lead.emailDrafts ?? [];
      const hasDraft = drafts.length > 0;
      const latestDraft = drafts[0] ?? null;

      const hasInitialDraft = drafts.some(d =>
        ['pending', 'approved', 'sent'].includes(d.approvalStatus ?? '')
      );
      const recentlySent = drafts.some(d =>
        d.approvalStatus === 'sent' && d.sentAt && new Date(d.sentAt) > sevenDaysAgo
      );

      const gate = runPreDraftGates(lead);
      const blocked = gate.blocked || hasInitialDraft || recentlySent;
      const blockReason = gate.blocked
        ? gate.reason
        : recentlySent
          ? 'Contacted within last 7 days'
          : hasInitialDraft
            ? `Draft already exists (${latestDraft?.approvalStatus ?? 'pending'})`
            : null;

      const shouldContact = !blocked && need.score !== 'NO' && pay.score !== 'LOW';

      return {
        id: lead.id,
        businessName: lead.businessName,
        category: lead.category,
        country: lead.country,
        email: lead.email,
        leadScore: lead.leadScore,
        leadClassification: lead.leadClassification,
        emailStatus: lead.emailStatus,
        needScore: need.score,
        needReason: need.reason,
        payScore: pay.score,
        payReason: pay.reason,
        budgetRange: pay.budgetRange,
        estimatedBudgetMin: lead.estimatedBudgetMin,
        estimatedBudgetMax: lead.estimatedBudgetMax,
        recommendedService: lead.recommendedService || 'Business Website + SEO',
        hasDraft,
        draftStatus: hasDraft ? latestDraft?.approvalStatus : null,
        shouldContact,
        hasEmail: isValidEmail(lead.email),
        blockReason,
      };
    });

    // Aggregate counters
    const approvedDrafts = leads.reduce((n, l) =>
      n + (l.emailDrafts?.filter(d => d.approvalStatus === 'approved').length ?? 0), 0);
    const sentDrafts = leads.reduce((n, l) =>
      n + (l.emailDrafts?.filter(d => d.approvalStatus === 'sent').length ?? 0), 0);

    const summary = {
      total: assessed.length,
      needYes: assessed.filter(a => a.needScore === 'YES').length,
      needMaybe: assessed.filter(a => a.needScore === 'MAYBE').length,
      needNo: assessed.filter(a => a.needScore === 'NO').length,
      payHigh: assessed.filter(a => a.payScore === 'HIGH').length,
      payMedium: assessed.filter(a => a.payScore === 'MEDIUM').length,
      payLow: assessed.filter(a => a.payScore === 'LOW').length,
      shouldContact: assessed.filter(a => a.shouldContact).length,
      hasDraft: assessed.filter(a => a.hasDraft).length,
      needsDraft: assessed.filter(a => a.shouldContact && !a.hasDraft).length,
      noEmail: assessed.filter(a => !a.hasEmail).length,
      approvedDrafts,
      sentDrafts,
      replies: repliesTotal,
      interestedReplies,
    };

    return NextResponse.json({ leads: assessed, summary });
  } catch (error) {
    console.error('[auto-draft GET]', error);
    return NextResponse.json({ error: 'Failed to assess leads' }, { status: 500 });
  }
}

// ── POST — generate drafts for ALL qualifying leads ───────────────────────────

interface AutoDraftResultItem {
  businessName: string;
  needScore: string;
  payScore: string;
  budgetRange: string;
  drafted: boolean;
  skipped?: string;
  failed?: string;
}

export async function POST(_request: NextRequest) {
  try {
    const settings = await prisma.outreachSettings.findFirst();
    const fromName = settings?.fromName || 'Kapilash';
    const fromWebsite = process.env.OUTREACH_FROM_WEBSITE || '';
    const signature = settings?.emailSignature || `${fromName}\nKapi Growth AI\nWhatsApp: +94 XX XXX XXXX`;
    const complianceFooter = settings?.complianceFooter ||
      "If this is not relevant, please reply 'not interested' and I won't follow up.\nReply 'unsubscribe' to be removed from my list.";

    const leads = await prisma.lead.findMany({
      where: {
        isArchived: false,
        leadScore: { gt: 0 },
      },
      include: {
        emailDrafts: {
          select: { id: true, approvalStatus: true, sentAt: true, sequence: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    const results: AutoDraftResultItem[] = [];
    let drafted = 0;
    let skipped = 0;
    let failed = 0;

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    for (const lead of leads) {
      // ── Gate 1-5: basic safety ─────────────────────────────────────────────
      const gate = runPreDraftGates(lead);
      if (gate.blocked) {
        results.push({ businessName: lead.businessName, needScore: '—', payScore: '—', budgetRange: '—', drafted: false, skipped: gate.reason });
        skipped++;
        continue;
      }

      // ── Gate 6: duplicate prevention ──────────────────────────────────────
      const existingInitialDraft = lead.emailDrafts.find(d =>
        d.sequence === 1 && ['pending', 'approved', 'sent'].includes(d.approvalStatus ?? '')
      );
      if (existingInitialDraft) {
        results.push({ businessName: lead.businessName, needScore: '—', payScore: '—', budgetRange: '—', drafted: false, skipped: `Draft already exists (${existingInitialDraft.approvalStatus})` });
        skipped++;
        continue;
      }

      // ── Gate 7: recent contact ─────────────────────────────────────────────
      const recentlySent = lead.emailDrafts.some(d =>
        d.approvalStatus === 'sent' && d.sentAt && new Date(d.sentAt) > sevenDaysAgo
      );
      if (recentlySent) {
        results.push({ businessName: lead.businessName, needScore: '—', payScore: '—', budgetRange: '—', drafted: false, skipped: 'Contacted within last 7 days' });
        skipped++;
        continue;
      }

      // ── Score ──────────────────────────────────────────────────────────────
      const need = scoreNeed(lead);
      const pay = scoreCanPay(lead);

      if (need.score === 'NO' && pay.score === 'LOW') {
        results.push({ businessName: lead.businessName, needScore: need.score, payScore: pay.score, budgetRange: pay.budgetRange, drafted: false, skipped: 'No clear need + low USD potential' });
        skipped++;
        continue;
      }

      // ── Build + validate draft ─────────────────────────────────────────────
      try {
        const problems: string[] = (() => {
          try { return JSON.parse(lead.detectedProblems || '[]'); } catch { return []; }
        })();

        const draftInput: DraftInput = {
          businessName: lead.businessName,
          contactPerson: lead.contactPerson || undefined,
          category: lead.category,
          country: lead.country,
          city: lead.city || undefined,
          detectedProblems: problems.length > 0 ? problems : [need.reason],
          recommendedService: lead.recommendedService || 'Business Website + SEO + WhatsApp Lead Flow',
          estimatedBudgetMin: lead.estimatedBudgetMin || 149,
          estimatedBudgetMax: lead.estimatedBudgetMax || 500,
          pitchAngle: lead.pitchAngle || need.reason,
          fromName,
          fromWebsite,
          signature,
          complianceFooter,
        };

        const draft = buildEmailBody(1, draftInput);

        // Draft quality validation
        const quality = validateDraftQuality(draft, draftInput);
        if (!quality.valid) {
          results.push({
            businessName: lead.businessName,
            needScore: need.score,
            payScore: pay.score,
            budgetRange: pay.budgetRange,
            drafted: false,
            failed: `Quality check: ${quality.reasons.join('; ')}`,
          });
          failed++;
          continue;
        }

        const checks = await runSafetyChecks(lead.id, draft.body, draft.subject, {
          dailySendLimit: settings?.dailySendLimit || 20,
        });

        // Save as PENDING — never auto-approved, never auto-sent
        await prisma.emailDraft.create({
          data: {
            leadId: lead.id,
            subject: draft.subject,
            body: draft.body,
            bodyText: draft.bodyText,
            isFollowUp: false,
            sequence: 1,
            approvalStatus: 'pending',
            checkHasEmail: checks.checks.hasEmail.pass,
            checkPersonalized: checks.checks.isPersonalized.pass,
            checkNotDuplicate: checks.checks.notDuplicate.pass,
            checkDailyLimit: checks.checks.withinDailyLimit.pass,
            checkLeadQuality: checks.checks.leadQuality.pass,
            allChecksPass: checks.allPass,
          },
        });

        await prisma.lead.update({
          where: { id: lead.id },
          data: { emailStatus: 'draft_ready' },
        });

        results.push({ businessName: lead.businessName, needScore: need.score, payScore: pay.score, budgetRange: pay.budgetRange, drafted: true });
        drafted++;
      } catch (err) {
        results.push({
          businessName: lead.businessName,
          needScore: '—',
          payScore: '—',
          budgetRange: '—',
          drafted: false,
          failed: String(err),
        });
        failed++;
      }
    }

    return NextResponse.json({
      drafted,
      skipped,
      failed,
      total: leads.length,
      results,
      message: `✅ ${drafted} draft${drafted !== 1 ? 's' : ''} created · ${skipped} skipped · ${failed} failed`,
    });
  } catch (error) {
    console.error('[auto-draft POST]', error);
    return NextResponse.json({ error: 'Failed to generate drafts' }, { status: 500 });
  }
}
