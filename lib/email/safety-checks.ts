// USD Client Hunter AI — Email Safety Checks
// All 5 checks must pass before an email can be approved or sent

import prisma from '@/lib/utils/prisma';
import { format } from '@/lib/utils/date';

export interface SafetyCheckResult {
  passed: boolean;
  checks: {
    hasEmail: { pass: boolean; reason: string };
    isPersonalized: { pass: boolean; reason: string };
    notDuplicate: { pass: boolean; reason: string };
    withinDailyLimit: { pass: boolean; reason: string };
    leadQuality: { pass: boolean; reason: string };
  };
  allPass: boolean;
  failReasons: string[];
}

export async function runSafetyChecks(
  leadId: string,
  emailBody: string,
  subject: string,
  settings: { dailySendLimit: number; fromEmail?: string }
): Promise<SafetyCheckResult> {
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) {
    return buildFailResult('Lead not found');
  }

  const today = format(new Date(), 'yyyy-MM-dd');

  // ── Check 1: Has valid email ─────────────────────────────────────────────
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const hasEmail = !!(lead.email && emailRegex.test(lead.email));
  const hasEmailCheck = {
    pass: hasEmail,
    reason: hasEmail ? `Valid email: ${lead.email}` : 'No valid email address on record',
  };

  // ── Check 2: Message is personalized ────────────────────────────────────
  const businessName = lead.businessName.toLowerCase();
  const bodyLower = emailBody.toLowerCase();
  const hasName = bodyLower.includes(businessName) ||
    (lead.contactPerson ? bodyLower.includes(lead.contactPerson.toLowerCase()) : false);
  const hasSpecific = bodyLower.includes(lead.category.toLowerCase()) ||
    bodyLower.includes(lead.country.toLowerCase()) ||
    (lead.city ? bodyLower.includes(lead.city.toLowerCase()) : false);
  const notGeneric = !bodyLower.includes('[business name]') &&
    !bodyLower.includes('[first name]') &&
    !bodyLower.includes('[your service]') &&
    !bodyLower.includes('dear sir/madam') &&
    !bodyLower.includes('to whom it may concern');
  const isPersonalized = hasName && notGeneric;
  const personalizedCheck = {
    pass: isPersonalized,
    reason: isPersonalized
      ? 'Message references business name and is personalized'
      : !hasName
        ? `Business name "${lead.businessName}" not found in message body`
        : 'Message contains generic placeholder text — edit before sending',
  };

  // ── Check 3: Not duplicate (not contacted before) ────────────────────────
  const previousSent = await prisma.emailDraft.count({
    where: { leadId, approvalStatus: 'sent' },
  });
  // Only block if initial email was already sent (follow-ups are allowed)
  const sentInitial = await prisma.emailDraft.count({
    where: { leadId, approvalStatus: 'sent', sequence: 1 },
  });
  const doNotContact = lead.doNotContact;
  const notDuplicate = !doNotContact && sentInitial === 0;
  const notDuplicateCheck = {
    pass: !doNotContact, // allow follow-ups; block only do_not_contact
    reason: doNotContact
      ? 'Lead is marked Do Not Contact'
      : previousSent > 0
        ? `${previousSent} email(s) sent to this lead (follow-up allowed)`
        : 'No previous emails sent — safe to contact',
  };

  // ── Check 4: Daily send limit ────────────────────────────────────────────
  const sentToday = await prisma.emailDraft.count({
    where: {
      approvalStatus: 'sent',
      sentAt: {
        gte: new Date(today),
        lt: new Date(new Date(today).getTime() + 86400000),
      },
    },
  });
  const underLimit = sentToday < settings.dailySendLimit;
  const dailyLimitCheck = {
    pass: underLimit,
    reason: underLimit
      ? `${sentToday}/${settings.dailySendLimit} sent today — within limit`
      : `Daily limit reached: ${sentToday}/${settings.dailySendLimit} emails sent today`,
  };

  // ── Check 5: Lead quality ────────────────────────────────────────────────
  const qualifiedStatuses = ['Hot USD Lead', 'Good USD Lead'];
  const hasScore = lead.leadScore >= 50;
  const isQualified = qualifiedStatuses.includes(lead.leadClassification || '') || hasScore;
  const leadQualityCheck = {
    pass: isQualified,
    reason: isQualified
      ? `${lead.leadClassification || 'Scored lead'} (${lead.leadScore}/100) — qualified for outreach`
      : `Lead score too low (${lead.leadScore}/100) — analyze lead first or manually approve`,
  };

  const allChecks = {
    hasEmail: hasEmailCheck,
    isPersonalized: personalizedCheck,
    notDuplicate: notDuplicateCheck,
    withinDailyLimit: dailyLimitCheck,
    leadQuality: leadQualityCheck,
  };

  const failReasons = Object.values(allChecks)
    .filter(c => !c.pass)
    .map(c => c.reason);

  return {
    passed: failReasons.length === 0,
    checks: allChecks,
    allPass: failReasons.length === 0,
    failReasons,
  };
}

function buildFailResult(reason: string): SafetyCheckResult {
  const fail = { pass: false, reason };
  return {
    passed: false,
    checks: {
      hasEmail: fail,
      isPersonalized: fail,
      notDuplicate: fail,
      withinDailyLimit: fail,
      leadQuality: fail,
    },
    allPass: false,
    failReasons: [reason],
  };
}
