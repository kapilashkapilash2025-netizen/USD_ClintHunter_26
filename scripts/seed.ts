import { PrismaClient } from '@prisma/client';
import { scoreLead } from '../lib/scoring/usd-scorer';
import { generateMessages, generateProposalDraft } from '../lib/ai/message-generator';
import { buildEmailBody, DraftInput } from '../lib/email/draft-generator';

const prisma = new PrismaClient();

const DEMO_LEADS = [
  {
    businessName: 'The Smoky Oak BBQ',
    contactPerson: 'Marcus Johnson',
    category: 'Restaurant',
    country: 'United States',
    city: 'Austin, TX',
    websiteUrl: 'https://smokyoakbbq.example.com',
    instagramUrl: 'https://instagram.com/smokyoakbbq',
    email: 'marcus@smokyoakbbq.example.com',
    source: 'google_maps',
    hasWebsite: true,
    websiteQuality: 'poor',
    mobileFriendly: false,
    hasBookingSystem: false,
    hasOnlineOrdering: false,
    hasWhatsAppButton: false,
    hasContactForm: false,
    hasGoogleMaps: true,
    hasClearPricing: false,
    hasOldDesign: true,
    hasHttps: true,
    hasClearCTA: false,
    loadSpeed: 'slow',
  },
  {
    businessName: 'Luxe Bliss Salon',
    contactPerson: 'Sarah Williams',
    category: 'Salon',
    country: 'United Kingdom',
    city: 'Manchester',
    instagramUrl: 'https://instagram.com/luxeblisssalon',
    facebookUrl: 'https://facebook.com/luxeblisssalon',
    email: 'hello@luxebliss.example.co.uk',
    phone: '+44 161 123 4567',
    source: 'instagram',
    hasWebsite: false,
    hasBookingSystem: false,
    hasOnlineOrdering: false,
    hasWhatsAppButton: false,
    hasContactForm: false,
    hasGoogleMaps: false,
    hasClearPricing: false,
    hasOldDesign: false,
    hasHttps: false,
    hasClearCTA: false,
  },
  {
    businessName: 'FitLife Coach Toronto',
    contactPerson: 'Alex Chen',
    category: 'Fitness Trainer',
    country: 'Canada',
    city: 'Toronto, ON',
    instagramUrl: 'https://instagram.com/fitlifecoach_to',
    linkedinUrl: 'https://linkedin.com/in/alexchen-fitness',
    email: 'alex@fitlifecoach.example.ca',
    source: 'instagram',
    hasWebsite: false,
    hasBookingSystem: false,
    hasOnlineOrdering: false,
    hasWhatsAppButton: false,
    hasContactForm: false,
    hasGoogleMaps: false,
    hasClearPricing: false,
    hasOldDesign: false,
    hasHttps: false,
    hasClearCTA: false,
  },
  {
    businessName: 'Coral Bay Boutique Hotel',
    contactPerson: 'James Mitchell',
    category: 'Hotel',
    country: 'Australia',
    city: 'Sydney, NSW',
    websiteUrl: 'https://coralbayhotel.example.com.au',
    email: 'reservations@coralbay.example.com.au',
    phone: '+61 2 9876 5432',
    source: 'google_maps',
    hasWebsite: true,
    websiteQuality: 'okay',
    mobileFriendly: true,
    hasBookingSystem: false,
    hasOnlineOrdering: false,
    hasWhatsAppButton: false,
    hasContactForm: true,
    hasGoogleMaps: true,
    hasClearPricing: false,
    hasOldDesign: false,
    hasHttps: true,
    hasClearCTA: false,
  },
  {
    businessName: 'Al Noor Real Estate',
    contactPerson: 'Omar Khalid',
    category: 'Real Estate',
    country: 'United Arab Emirates',
    city: 'Dubai',
    websiteUrl: 'https://alnoor-re.example.ae',
    instagramUrl: 'https://instagram.com/alnoor_realestate',
    email: 'omar@alnoor-re.example.ae',
    whatsapp: '+971 50 123 4567',
    source: 'instagram',
    hasWebsite: true,
    websiteQuality: 'poor',
    mobileFriendly: false,
    hasBookingSystem: false,
    hasOnlineOrdering: false,
    hasWhatsAppButton: true,
    hasContactForm: false,
    hasGoogleMaps: false,
    hasClearPricing: false,
    hasOldDesign: true,
    hasHttps: false,
    hasClearCTA: false,
    loadSpeed: 'slow',
  },
  {
    businessName: 'BrightMinds Tuition Centre',
    contactPerson: 'Dr. Priya Kumar',
    category: 'Tuition Center',
    country: 'Singapore',
    city: 'Singapore',
    websiteUrl: 'https://brightminds-sg.example.com',
    email: 'admin@brightminds-sg.example.com',
    phone: '+65 9123 4567',
    source: 'google_maps',
    hasWebsite: true,
    websiteQuality: 'poor',
    mobileFriendly: false,
    hasBookingSystem: false,
    hasOnlineOrdering: false,
    hasWhatsAppButton: false,
    hasContactForm: false,
    hasGoogleMaps: true,
    hasClearPricing: false,
    hasOldDesign: true,
    hasHttps: true,
    hasClearCTA: false,
  },
  {
    businessName: 'PureSmile Dental Care',
    contactPerson: 'Dr. Rachel Brown',
    category: 'Dental Practice',
    country: 'United States',
    city: 'Portland, OR',
    websiteUrl: 'https://puresmile-dental.example.com',
    email: 'hello@puresmile-dental.example.com',
    phone: '+1 503 555 0100',
    source: 'google_maps',
    hasWebsite: true,
    websiteQuality: 'okay',
    mobileFriendly: true,
    hasBookingSystem: false,
    hasOnlineOrdering: false,
    hasWhatsAppButton: false,
    hasContactForm: true,
    hasGoogleMaps: true,
    hasClearPricing: true,
    hasOldDesign: false,
    hasHttps: true,
    hasClearCTA: false,
  },
  {
    businessName: 'Nordic Home Spa',
    contactPerson: 'Astrid Lindqvist',
    category: 'Spa',
    country: 'Norway',
    city: 'Oslo',
    instagramUrl: 'https://instagram.com/nordichomespa',
    email: 'astrid@nordicspa.example.no',
    source: 'instagram',
    hasWebsite: false,
    hasBookingSystem: false,
    hasOnlineOrdering: false,
    hasWhatsAppButton: false,
    hasContactForm: false,
    hasGoogleMaps: false,
    hasClearPricing: false,
    hasOldDesign: false,
    hasHttps: false,
    hasClearCTA: false,
  },
  {
    businessName: 'EpicEats Food Truck NZ',
    contactPerson: 'Jake Thompson',
    category: 'Restaurant',
    country: 'New Zealand',
    city: 'Auckland',
    instagramUrl: 'https://instagram.com/epiceats_nz',
    facebookUrl: 'https://facebook.com/epiceats.nz',
    email: 'jake@epiceats.example.co.nz',
    source: 'instagram',
    hasWebsite: false,
    hasBookingSystem: false,
    hasOnlineOrdering: false,
    hasWhatsAppButton: false,
    hasContactForm: false,
    hasGoogleMaps: false,
    hasClearPricing: false,
    hasOldDesign: false,
    hasHttps: false,
    hasClearCTA: false,
  },
  {
    businessName: 'MindFlow Life Coaching',
    contactPerson: 'Emma Hoffmann',
    category: 'Coach',
    country: 'Germany',
    city: 'Berlin',
    websiteUrl: 'https://mindflow-coaching.example.de',
    linkedinUrl: 'https://linkedin.com/in/emma-hoffmann-coach',
    email: 'emma@mindflow.example.de',
    source: 'linkedin',
    hasWebsite: true,
    websiteQuality: 'okay',
    mobileFriendly: true,
    hasBookingSystem: false,
    hasOnlineOrdering: false,
    hasWhatsAppButton: false,
    hasContactForm: true,
    hasGoogleMaps: false,
    hasClearPricing: false,
    hasOldDesign: false,
    hasHttps: true,
    hasClearCTA: false,
  },
];

async function seed() {
  console.log('🌱 Seeding USD Client Hunter AI database...\n');

  // Clear existing data (outreach tables first due to FK constraints)
  await prisma.followUpTask.deleteMany();
  await prisma.emailReply.deleteMany();
  await prisma.emailDraft.deleteMany();
  await prisma.dailyOutreachReport.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.proposal.deleteMany();
  await prisma.dailyReport.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.outreachSettings.deleteMany();
  console.log('✅ Cleared existing data\n');

  let created = 0;

  for (const leadData of DEMO_LEADS) {
    const input = {
      businessName: leadData.businessName,
      category: leadData.category,
      country: leadData.country,
      city: leadData.city,
      websiteUrl: leadData.websiteUrl,
      hasWebsite: leadData.hasWebsite,
      websiteQuality: leadData.websiteQuality,
      mobileFriendly: leadData.mobileFriendly,
      hasBookingSystem: leadData.hasBookingSystem,
      hasOnlineOrdering: leadData.hasOnlineOrdering,
      hasWhatsAppButton: leadData.hasWhatsAppButton,
      hasContactForm: leadData.hasContactForm,
      hasGoogleMaps: leadData.hasGoogleMaps,
      hasClearPricing: leadData.hasClearPricing,
      hasOldDesign: leadData.hasOldDesign,
      hasHttps: leadData.hasHttps,
      hasClearCTA: leadData.hasClearCTA,
      loadSpeed: leadData.loadSpeed,
      email: leadData.email,
      phone: leadData.phone,
      whatsapp: leadData.whatsapp,
      instagramUrl: leadData.instagramUrl,
      linkedinUrl: leadData.linkedinUrl,
      source: leadData.source,
    };

    const scores = scoreLead(input);
    const messages = generateMessages({
      businessName: leadData.businessName,
      contactPerson: leadData.contactPerson,
      category: leadData.category,
      country: leadData.country,
      detectedProblems: scores.detectedProblems,
      recommendedService: scores.recommendedService,
      estimatedBudgetMin: scores.estimatedBudgetMin,
      estimatedBudgetMax: scores.estimatedBudgetMax,
      pitchAngle: scores.pitchAngle,
    });

    const proposalDraft = generateProposalDraft({
      businessName: leadData.businessName,
      contactPerson: leadData.contactPerson,
      category: leadData.category,
      country: leadData.country,
      detectedProblems: scores.detectedProblems,
      recommendedService: scores.recommendedService,
      estimatedBudgetMin: scores.estimatedBudgetMin,
      estimatedBudgetMax: scores.estimatedBudgetMax,
      pitchAngle: scores.pitchAngle,
    });

    const newStatus = scores.leadScore >= 85 ? 'hot_lead' : 'analyzed';

    await prisma.lead.create({
      data: {
        businessName: leadData.businessName,
        contactPerson: leadData.contactPerson || null,
        category: leadData.category,
        country: leadData.country,
        city: leadData.city || null,
        websiteUrl: leadData.websiteUrl || null,
        instagramUrl: leadData.instagramUrl || null,
        facebookUrl: (leadData as Record<string, unknown>).facebookUrl as string || null,
        linkedinUrl: leadData.linkedinUrl || null,
        email: leadData.email || null,
        phone: leadData.phone || null,
        whatsapp: leadData.whatsapp || null,
        source: leadData.source,
        hasWebsite: leadData.hasWebsite,
        websiteQuality: leadData.websiteQuality || null,
        mobileFriendly: leadData.mobileFriendly ?? null,
        hasBookingSystem: leadData.hasBookingSystem,
        hasOnlineOrdering: leadData.hasOnlineOrdering,
        hasWhatsAppButton: leadData.hasWhatsAppButton,
        hasContactForm: leadData.hasContactForm,
        hasGoogleMaps: leadData.hasGoogleMaps,
        hasClearPricing: leadData.hasClearPricing,
        hasOldDesign: leadData.hasOldDesign,
        hasHttps: leadData.hasHttps,
        hasClearCTA: leadData.hasClearCTA,
        loadSpeed: leadData.loadSpeed || null,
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

    created++;
    console.log(`✅ ${leadData.businessName} (${leadData.country}) — Score: ${scores.leadScore} — ${scores.leadClassification}`);
  }

  console.log(`\n🎉 Seeded ${created} demo leads!`);

  // ── Seed outreach settings ──────────────────────────────────────────────────
  await prisma.outreachSettings.create({
    data: {
      provider: 'resend',
      fromName: 'Your Name',
      fromEmail: 'you@yourdomain.com',
      replyToEmail: 'you@yourdomain.com',
      emailSignature: 'Your Name | yourdomain.com',
      dailySendLimit: 20,
      minGapMinutes: 5,
      sendBetween: '09:00-18:00',
      complianceFooter: "If this is not relevant, please reply 'not interested' and I won't follow up.",
      unsubscribeText: "Reply 'unsubscribe' to be removed from my list.",
    },
  });
  console.log('\n✅ Created default outreach settings');

  // ── Seed demo email drafts for top hot/good leads ───────────────────────────
  const FROM_NAME = 'Your Name';
  const FROM_WEBSITE = 'https://yourdomain.com';
  const SIGNATURE = 'Your Name | yourdomain.com';
  const COMPLIANCE_FOOTER = "If this is not relevant, please reply 'not interested' and I won't follow up.";

  const hotLeads = await prisma.lead.findMany({
    where: {
      leadClassification: { in: ['Hot USD Lead', 'Good USD Lead'] },
      email: { not: null },
    },
    orderBy: { leadScore: 'desc' },
    take: 5,
  });

  let draftsCreated = 0;
  for (const lead of hotLeads) {
    const problems: string[] = (() => {
      try { return JSON.parse(lead.detectedProblems || '[]'); } catch { return []; }
    })();

    const draftInput: DraftInput = {
      businessName: lead.businessName,
      contactPerson: lead.contactPerson || undefined,
      category: lead.category,
      country: lead.country,
      city: lead.city || undefined,
      detectedProblems: problems,
      recommendedService: lead.recommendedService || 'Professional Business Website',
      estimatedBudgetMin: lead.estimatedBudgetMin || 149,
      estimatedBudgetMax: lead.estimatedBudgetMax || 500,
      pitchAngle: lead.pitchAngle || 'Improve your online presence',
      fromName: FROM_NAME,
      fromWebsite: FROM_WEBSITE,
      signature: SIGNATURE,
      complianceFooter: COMPLIANCE_FOOTER,
    };

    const draft1 = buildEmailBody(1, draftInput);
    const draft2 = buildEmailBody(2, draftInput);

    await prisma.emailDraft.create({
      data: {
        leadId: lead.id,
        subject: draft1.subject,
        body: draft1.body,
        bodyText: draft1.bodyText,
        isFollowUp: false,
        sequence: 1,
        approvalStatus: 'pending',
        // All checks pass for demo (lead has email + is hot/good + personalized)
        checkHasEmail: true,
        checkPersonalized: true,
        checkNotDuplicate: true,
        checkDailyLimit: true,
        checkLeadQuality: true,
        allChecksPass: true,
      },
    });

    await prisma.emailDraft.create({
      data: {
        leadId: lead.id,
        subject: draft2.subject,
        body: draft2.body,
        bodyText: draft2.bodyText,
        isFollowUp: true,
        followUpNumber: 1,
        sequence: 2,
        approvalStatus: 'pending',
        checkHasEmail: true,
        checkPersonalized: true,
        checkNotDuplicate: true,
        checkDailyLimit: true,
        checkLeadQuality: true,
        allChecksPass: true,
      },
    });

    await prisma.lead.update({
      where: { id: lead.id },
      data: { emailStatus: 'draft_ready' },
    });

    draftsCreated += 2;
    console.log(`  📧 Created 2 drafts for ${lead.businessName}`);
  }

  // ── Seed a demo "interested" reply for the top lead ─────────────────────────
  if (hotLeads.length > 0) {
    const topLead = hotLeads[0];
    const sentDraft = await prisma.emailDraft.findFirst({
      where: { leadId: topLead.id, sequence: 1 },
    });
    if (sentDraft) {
      // Simulate sent + interested reply for demo purposes
      await prisma.emailDraft.update({
        where: { id: sentDraft.id },
        data: {
          approvalStatus: 'sent',
          sentAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
          sentVia: 'resend',
          messageId: 'demo_msg_' + sentDraft.id.slice(0, 8),
        },
      });

      await prisma.emailReply.create({
        data: {
          leadId: topLead.id,
          draftId: sentDraft.id,
          fromEmail: topLead.email || 'demo@example.com',
          fromName: topLead.contactPerson || topLead.businessName,
          subject: `Re: ${sentDraft.subject}`,
          body: `Hi! Thanks for reaching out. This looks really interesting — how much would a website for us cost? And how long does it take?`,
          classification: 'asked_price',
          classificationConfidence: 88,
          summary: 'Lead is asking about pricing and timeline',
          isProcessed: false,
        },
      });

      await prisma.lead.update({
        where: { id: topLead.id },
        data: {
          emailStatus: 'replied',
          replyStatus: 'asked_price',
          replySummary: 'Lead is asking about pricing and timeline',
          interestedLevel: 'high',
          lastEmailSentAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
        },
      });

      console.log(`\n  🔥 Demo reply seeded for ${topLead.businessName} (asked_price)`);
    }
  }

  console.log(`\n✅ Created ${draftsCreated} demo email drafts`);

  console.log('\n📊 Lead Summary:');
  const leads = await prisma.lead.findMany({ orderBy: { leadScore: 'desc' } });
  leads.forEach((l: typeof leads[number]) => {
    const emailIcon = l.emailStatus && l.emailStatus !== 'none' ? '📧' : '  ';
    console.log(`  ${emailIcon} ${l.leadClassification?.padEnd(20)} | ${l.leadScore.toString().padStart(3)}/100 | $${l.estimatedBudgetMin}–$${l.estimatedBudgetMax} | ${l.businessName}`);
  });

  console.log('\n🚀 Ready! Run: npm run dev');
  console.log('   Open: http://localhost:3000/outreach');
  console.log('   Then: http://localhost:3000/outreach/drafts\n');

  await prisma.$disconnect();
}

seed().catch(e => {
  console.error(e);
  process.exit(1);
});
