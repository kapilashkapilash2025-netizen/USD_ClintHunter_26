// USD Client Hunter AI - Personalized Message Generator
// Generates professional, non-spammy outreach messages

export interface MessageInput {
  businessName: string;
  contactPerson?: string;
  category: string;
  country: string;
  detectedProblems: string[];
  recommendedService: string;
  estimatedBudgetMin: number;
  estimatedBudgetMax: number;
  pitchAngle: string;
}

export interface MessageSet {
  instagram: string;
  email: string;
  whatsapp: string;
  linkedin: string;
  followUp1: string;
  followUp2: string;
  followUp3: string;
}

const greetings = (name: string, contactPerson?: string): string => {
  if (contactPerson) return `Hi ${contactPerson}`;
  return `Hi there`;
};

export function generateMessages(input: MessageInput): MessageSet {
  const greeting = greetings(input.businessName, input.contactPerson);
  const mainProblem = input.detectedProblems[0] || 'your online presence could be improved';
  const problemShort = mainProblem.toLowerCase().replace('no ', 'missing ');

  // Instagram DM — under 80 words, casual professional
  const instagram = `${greeting} 👋

I was browsing ${input.category} businesses in ${input.country} and came across ${input.businessName}.

I noticed ${problemShort} — which could be costing you customers every day.

I build ${input.recommendedService.toLowerCase()} for businesses like yours.

Would it be okay if I sent a quick demo idea specifically for ${input.businessName}? No pressure at all.`;

  // Email — slightly longer, more formal
  const email = `Subject: Quick idea for ${input.businessName} — ${input.recommendedService}

${greeting},

I recently came across ${input.businessName} and was impressed by your ${input.category} business.

While reviewing your online presence, I noticed ${mainProblem.toLowerCase()}. For a ${input.category} business in ${input.country}, this could mean missed bookings/orders every single day.

I specialize in building ${input.recommendedService.toLowerCase()} for businesses exactly like yours. ${input.pitchAngle}.

Estimated investment: $${input.estimatedBudgetMin}–$${input.estimatedBudgetMax} | Delivery: 3–7 days

Would you be open to a quick 5-minute chat or should I just send over a demo mockup for ${input.businessName}?

Best regards,
[Your Name]
[Your Website]`;

  // WhatsApp — conversational, short
  const whatsapp = `Hi ${input.contactPerson || 'there'}, I'm a web developer who builds ${input.recommendedService.toLowerCase()} for ${input.category} businesses.

I checked ${input.businessName} and noticed ${problemShort}.

I'd love to show you a quick concept. Can I send a demo?`;

  // LinkedIn — most professional
  const linkedin = `Hi ${input.contactPerson || 'there'},

I came across ${input.businessName} and noticed an opportunity to help grow your ${input.category} business digitally.

Specifically: ${mainProblem.toLowerCase()}.

I build ${input.recommendedService.toLowerCase()} for ${input.category} businesses in ${input.country}. ${input.pitchAngle}.

Would you be open to a brief conversation? Happy to share examples from similar clients.

Best,
[Your Name]`;

  // Follow-up 1 (1 day later)
  const followUp1 = `${greeting} 👋

Just a gentle follow-up on my previous message about ${input.businessName}.

I know you're busy running your business — just wanted to make sure my message didn't get lost.

Happy to share a quick mockup for free so you can see the idea before committing to anything.

Would that work for you?`;

  // Follow-up 2 (3 days later)
  const followUp2 = `${greeting},

I built a quick concept for ${input.businessName} based on what I noticed — ${problemShort}.

Would it be okay if I shared it? It takes 2 seconds to look at and you can tell me if it's useful.

No sales pitch, just a demo to show what's possible.`;

  // Follow-up 3 (7 days later)
  const followUp3 = `${greeting},

Last message from me — I don't want to bother you!

I have a small demo ready for ${input.businessName} showing how a ${input.recommendedService.toLowerCase()} could look for your business.

If you're ever interested, feel free to reply. I'll be happy to help.

Wishing ${input.businessName} continued success! 🙌`;

  return { instagram, email, whatsapp, linkedin, followUp1, followUp2, followUp3 };
}

export function generateProposalDraft(input: MessageInput): string {
  return `# Project Proposal — ${input.businessName}

**Prepared by:** [Your Name]
**Date:** ${new Date().toLocaleDateString()}
**Project:** ${input.recommendedService}

---

## Problem Summary

${input.businessName} currently has ${input.detectedProblems.length > 0 ? input.detectedProblems.join(', ').toLowerCase() : 'opportunities to improve digital presence'}. This means potential customers may be choosing competitors who are easier to find and book online.

## Recommended Solution

**${input.recommendedService}**

${input.pitchAngle}.

## Deliverables

- Professional, mobile-responsive design
- ${input.recommendedService}
- Contact form / WhatsApp integration
- Google Maps integration
- Basic SEO setup
- 30 days post-launch support

## Timeline

| Phase | Duration |
|-------|----------|
| Design mockup | 1–2 days |
| Development | 2–5 days |
| Review & launch | 1 day |
| **Total** | **3–7 days** |

## Investment Options

### Starter — $${input.estimatedBudgetMin}
Core features to get you started quickly.

### Growth — $${Math.round((input.estimatedBudgetMin + input.estimatedBudgetMax) / 2)}
Full-featured solution with all integrations.

### Premium — $${input.estimatedBudgetMax}+
Advanced automation + ongoing support.

## Payment Terms
- 50% upfront to start
- 50% on completion

## Next Steps
1. Reply to confirm interest
2. Brief 15-min call to align on design
3. We start building within 24 hours

Looking forward to working with ${input.businessName}!

---
*[Your Name] | [Your Email] | [Your Website]*`;
}
