import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';
import { scoreLead, LeadInput } from '@/lib/scoring/usd-scorer';
import { generateMessages, generateProposalDraft } from '@/lib/ai/message-generator';

export async function POST(request: NextRequest) {
  try {
    const { leadId, analyzeAll } = await request.json();

    if (analyzeAll) {
      // Analyze all unanalyzed leads
      const leads = await prisma.lead.findMany({
        where: { leadScore: 0, isArchived: false },
        take: 100,
      });

      let analyzed = 0;
      for (const lead of leads) {
        await analyzeSingleLead(lead.id, lead);
        analyzed++;
      }

      return NextResponse.json({ success: true, analyzed });
    }

    if (leadId) {
      const lead = await prisma.lead.findUnique({ where: { id: leadId } });
      if (!lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
      const updated = await analyzeSingleLead(leadId, lead);
      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: 'leadId or analyzeAll required' }, { status: 400 });
  } catch (error) {
    console.error('Analyze error:', error);
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 });
  }
}

async function analyzeSingleLead(id: string, lead: Record<string, unknown>) {
  const input: LeadInput = {
    businessName: String(lead.businessName || ''),
    category: String(lead.category || ''),
    country: String(lead.country || ''),
    city: lead.city ? String(lead.city) : undefined,
    websiteUrl: lead.websiteUrl ? String(lead.websiteUrl) : undefined,
    hasWebsite: Boolean(lead.hasWebsite),
    websiteQuality: lead.websiteQuality ? String(lead.websiteQuality) : undefined,
    mobileFriendly: lead.mobileFriendly as boolean | undefined,
    hasBookingSystem: Boolean(lead.hasBookingSystem),
    hasOnlineOrdering: Boolean(lead.hasOnlineOrdering),
    hasWhatsAppButton: Boolean(lead.hasWhatsAppButton),
    hasContactForm: Boolean(lead.hasContactForm),
    hasGoogleMaps: Boolean(lead.hasGoogleMaps),
    hasClearPricing: Boolean(lead.hasClearPricing),
    hasOldDesign: Boolean(lead.hasOldDesign),
    hasHttps: Boolean(lead.hasHttps),
    hasClearCTA: Boolean(lead.hasClearCTA),
    loadSpeed: lead.loadSpeed ? String(lead.loadSpeed) : undefined,
    email: lead.email ? String(lead.email) : undefined,
    phone: lead.phone ? String(lead.phone) : undefined,
    whatsapp: lead.whatsapp ? String(lead.whatsapp) : undefined,
    instagramUrl: lead.instagramUrl ? String(lead.instagramUrl) : undefined,
    linkedinUrl: lead.linkedinUrl ? String(lead.linkedinUrl) : undefined,
    source: String(lead.source || 'manual'),
  };

  const scores = scoreLead(input);
  const messages = generateMessages({
    businessName: input.businessName,
    contactPerson: lead.contactPerson ? String(lead.contactPerson) : undefined,
    category: input.category,
    country: input.country,
    detectedProblems: scores.detectedProblems,
    recommendedService: scores.recommendedService,
    estimatedBudgetMin: scores.estimatedBudgetMin,
    estimatedBudgetMax: scores.estimatedBudgetMax,
    pitchAngle: scores.pitchAngle,
  });

  const proposalDraft = generateProposalDraft({
    businessName: input.businessName,
    contactPerson: lead.contactPerson ? String(lead.contactPerson) : undefined,
    category: input.category,
    country: input.country,
    detectedProblems: scores.detectedProblems,
    recommendedService: scores.recommendedService,
    estimatedBudgetMin: scores.estimatedBudgetMin,
    estimatedBudgetMax: scores.estimatedBudgetMax,
    pitchAngle: scores.pitchAngle,
  });

  const newStatus = scores.leadScore >= 85 ? 'hot_lead' :
    scores.leadScore >= 70 ? 'analyzed' : 'analyzed';

  return await prisma.lead.update({
    where: { id },
    data: {
      leadScore: scores.leadScore,
      usdPotentialScore: scores.usdPotentialScore,
      urgencyScore: scores.urgencyScore,
      leadClassification: scores.leadClassification,
      recommendedService: scores.recommendedService,
      estimatedBudgetMin: scores.estimatedBudgetMin,
      estimatedBudgetMax: scores.estimatedBudgetMax,
      detectedProblems: JSON.stringify(scores.detectedProblems),
      needDescription: scores.needDescription,
      whyTheyNeedHelp: scores.whyTheyNeedHelp,
      pitchAngle: scores.pitchAngle,
      riskLevel: scores.riskLevel,
      leadScoreExplanation: scores.leadScoreExplanation,
      recommendedAction: scores.recommendedAction,
      messageDraftInstagram: messages.instagram,
      messageDraftEmail: messages.email,
      messageDraftWhatsApp: messages.whatsapp,
      messageDraftLinkedIn: messages.linkedin,
      followUpMessage1: messages.followUp1,
      followUpMessage2: messages.followUp2,
      followUpMessage3: messages.followUp3,
      proposalDraft,
      status: newStatus,
    },
  });
}
