// USD Client Hunter AI - Lead Scoring Engine
// Rule-based scoring with AI-API-ready structure

export interface LeadInput {
  businessName: string;
  category: string;
  country: string;
  city?: string;
  websiteUrl?: string;
  hasWebsite: boolean;
  websiteQuality?: string;
  mobileFriendly?: boolean;
  hasBookingSystem: boolean;
  hasOnlineOrdering: boolean;
  hasWhatsAppButton: boolean;
  hasContactForm: boolean;
  hasGoogleMaps: boolean;
  hasClearPricing: boolean;
  hasOldDesign: boolean;
  hasHttps: boolean;
  hasClearCTA: boolean;
  loadSpeed?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  instagramUrl?: string;
  linkedinUrl?: string;
  source: string;
}

export interface ScoreResult {
  leadScore: number;
  usdPotentialScore: number;
  urgencyScore: number;
  leadClassification: string;
  recommendedService: string;
  estimatedBudgetMin: number;
  estimatedBudgetMax: number;
  detectedProblems: string[];
  needDescription: string;
  whyTheyNeedHelp: string;
  pitchAngle: string;
  riskLevel: string;
  leadScoreExplanation: string;
  recommendedAction: string;
}

// High USD-paying countries (weighted)
const HIGH_USD_COUNTRIES: Record<string, number> = {
  'United States': 100,
  'USA': 100,
  'US': 100,
  'United Kingdom': 95,
  'UK': 95,
  'Canada': 92,
  'Australia': 90,
  'New Zealand': 88,
  'Singapore': 87,
  'United Arab Emirates': 88,
  'UAE': 88,
  'Dubai': 88,
  'Switzerland': 92,
  'Norway': 90,
  'Sweden': 88,
  'Netherlands': 87,
  'Germany': 85,
};

// Niche profitability scores
const NICHE_SCORES: Record<string, number> = {
  'restaurant': 80,
  'cafe': 75,
  'hotel': 90,
  'guest house': 82,
  'salon': 85,
  'spa': 87,
  'clinic': 92,
  'dental': 93,
  'dentist': 93,
  'real estate': 88,
  'property': 88,
  'fitness': 82,
  'gym': 80,
  'coach': 85,
  'consultant': 87,
  'tuition': 78,
  'education': 78,
  'school': 75,
  'ecommerce': 82,
  'event': 80,
  'creator': 72,
  'influencer': 70,
  'agency': 85,
  'startup': 80,
  'bakery': 68,
  'photography': 75,
  'lawyer': 90,
  'attorney': 90,
  'accountant': 85,
  'therapist': 80,
};

// Services by niche/problem combination
const SERVICE_MAP: Record<string, { service: string; min: number; max: number; pitch: string }> = {
  no_booking_salon: {
    service: 'Salon Appointment Booking Website',
    min: 300, max: 700,
    pitch: 'Let customers book appointments 24/7 without calling you',
  },
  no_booking_clinic: {
    service: 'Online Patient Appointment System',
    min: 500, max: 1200,
    pitch: 'Reduce front desk calls with online patient booking',
  },
  no_booking_fitness: {
    service: 'Gym Membership & Class Booking Page',
    min: 300, max: 800,
    pitch: 'Let members sign up and book classes online',
  },
  no_menu_restaurant: {
    service: 'QR Digital Menu System',
    min: 150, max: 400,
    pitch: 'Give customers instant access to your menu via QR code',
  },
  no_ordering_restaurant: {
    service: 'Restaurant Online Ordering Page',
    min: 300, max: 700,
    pitch: 'Accept orders directly and reduce third-party fees',
  },
  no_website: {
    service: 'Professional Business Website',
    min: 149, max: 500,
    pitch: 'Get found online with a professional web presence',
  },
  old_design: {
    service: 'Website Redesign',
    min: 300, max: 800,
    pitch: 'Modernize your website to match your quality service',
  },
  no_booking_hotel: {
    service: 'Hotel Direct Booking Website',
    min: 500, max: 1500,
    pitch: 'Take direct bookings and eliminate OTA commission fees',
  },
  no_website_realestate: {
    service: 'Real Estate Listing Website',
    min: 400, max: 1000,
    pitch: 'Showcase your listings professionally and capture leads',
  },
  no_system_coach: {
    service: 'Coaching Landing Page & Booking System',
    min: 300, max: 700,
    pitch: 'Convert visitors into booked discovery calls automatically',
  },
  no_website_ecommerce: {
    service: 'Product Catalog & Order Website',
    min: 400, max: 1200,
    pitch: 'Sell your products online with a clean store page',
  },
  needs_automation: {
    service: 'Business Automation Workflow',
    min: 400, max: 1200,
    pitch: 'Automate your repetitive tasks and save hours every week',
  },
  needs_dashboard: {
    service: 'Admin Dashboard & Reporting System',
    min: 500, max: 2000,
    pitch: 'Track all your key business metrics in one place',
  },
  needs_chatbot: {
    service: 'AI Chatbot Setup',
    min: 300, max: 800,
    pitch: 'Answer customer questions automatically 24/7',
  },
};

function getCountryScore(country: string): number {
  for (const [key, score] of Object.entries(HIGH_USD_COUNTRIES)) {
    if (country.toLowerCase().includes(key.toLowerCase())) return score;
  }
  return 40; // default for other countries
}

function getNicheScore(category: string): number {
  const cat = category.toLowerCase();
  for (const [key, score] of Object.entries(NICHE_SCORES)) {
    if (cat.includes(key)) return score;
  }
  return 60; // default
}

function detectProblems(input: LeadInput): string[] {
  const problems: string[] = [];
  if (!input.hasWebsite) problems.push('No website found');
  if (input.hasWebsite && input.hasOldDesign) problems.push('Outdated website design');
  if (input.hasWebsite && !input.mobileFriendly) problems.push('Website not mobile-friendly');
  if (input.hasWebsite && !input.hasHttps) problems.push('No HTTPS / insecure website');
  if (!input.hasBookingSystem) {
    const cat = input.category.toLowerCase();
    if (['salon', 'spa', 'clinic', 'dental', 'fitness', 'gym', 'coach', 'hotel', 'guest house', 'therapist'].some(n => cat.includes(n))) {
      problems.push('No online booking system');
    }
  }
  if (!input.hasOnlineOrdering) {
    const cat = input.category.toLowerCase();
    if (['restaurant', 'cafe', 'bakery', 'food'].some(n => cat.includes(n))) {
      problems.push('No online ordering system');
    }
  }
  if (!input.hasContactForm && input.hasWebsite) problems.push('No contact form on website');
  if (!input.hasWhatsAppButton && input.hasWebsite) problems.push('No WhatsApp button');
  if (!input.hasClearPricing && input.hasWebsite) problems.push('Pricing not clearly listed');
  if (!input.hasGoogleMaps && input.hasWebsite) problems.push('No Google Maps integration');
  if (!input.hasClearCTA && input.hasWebsite) problems.push('No clear call-to-action');
  if (input.loadSpeed === 'slow') problems.push('Website loads slowly');
  return problems;
}

function selectBestService(input: LeadInput, problems: string[]): {
  service: string; min: number; max: number; pitch: string; key: string;
} {
  const cat = input.category.toLowerCase();

  if (!input.hasWebsite) {
    if (cat.includes('real estate') || cat.includes('property')) {
      return { key: 'no_website_realestate', ...SERVICE_MAP.no_website_realestate };
    }
    if (cat.includes('ecommerce') || cat.includes('shop') || cat.includes('store')) {
      return { key: 'no_website_ecommerce', ...SERVICE_MAP.no_website_ecommerce };
    }
    return { key: 'no_website', ...SERVICE_MAP.no_website };
  }

  if (problems.includes('No online booking system')) {
    if (cat.includes('clinic') || cat.includes('dental') || cat.includes('dentist')) {
      return { key: 'no_booking_clinic', ...SERVICE_MAP.no_booking_clinic };
    }
    if (cat.includes('salon') || cat.includes('spa') || cat.includes('beauty')) {
      return { key: 'no_booking_salon', ...SERVICE_MAP.no_booking_salon };
    }
    if (cat.includes('hotel') || cat.includes('guest house') || cat.includes('resort')) {
      return { key: 'no_booking_hotel', ...SERVICE_MAP.no_booking_hotel };
    }
    if (cat.includes('fitness') || cat.includes('gym') || cat.includes('trainer')) {
      return { key: 'no_booking_fitness', ...SERVICE_MAP.no_booking_fitness };
    }
    if (cat.includes('coach') || cat.includes('consultant') || cat.includes('tutor')) {
      return { key: 'no_system_coach', ...SERVICE_MAP.no_system_coach };
    }
  }

  if (problems.includes('No online ordering system')) {
    if (cat.includes('restaurant') || cat.includes('cafe') || cat.includes('food')) {
      return { key: 'no_menu_restaurant', ...SERVICE_MAP.no_menu_restaurant };
    }
  }

  if (problems.includes('Outdated website design')) {
    return { key: 'old_design', ...SERVICE_MAP.old_design };
  }

  return { key: 'no_website', ...SERVICE_MAP.no_website };
}

function getContactabilityScore(input: LeadInput): number {
  let score = 0;
  if (input.email) score += 30;
  if (input.whatsapp) score += 25;
  if (input.instagramUrl) score += 20;
  if (input.phone) score += 15;
  if (input.linkedinUrl) score += 10;
  return Math.min(score, 100);
}

export function scoreLead(input: LeadInput): ScoreResult {
  const countryScore = getCountryScore(input.country);
  const nicheScore = getNicheScore(input.category);
  const problems = detectProblems(input);
  const contactability = getContactabilityScore(input);
  const bestService = selectBestService(input, problems);

  // USD Potential Score (how likely they pay in USD)
  const usdPotentialScore = Math.round(
    countryScore * 0.6 +
    nicheScore * 0.3 +
    contactability * 0.1
  );

  // Urgency Score (how urgently they need help)
  const urgencyBase = problems.length * 12;
  const urgencyBonus = !input.hasWebsite ? 25 : input.hasOldDesign ? 15 : 0;
  const urgencyScore = Math.min(urgencyBase + urgencyBonus, 100);

  // Lead Score (overall quality)
  const leadScore = Math.round(
    usdPotentialScore * 0.4 +
    urgencyScore * 0.3 +
    nicheScore * 0.2 +
    contactability * 0.1
  );

  // Classification
  let leadClassification: string;
  if (leadScore >= 85) leadClassification = 'Hot USD Lead';
  else if (leadScore >= 70) leadClassification = 'Good USD Lead';
  else if (leadScore >= 50) leadClassification = 'Medium Lead';
  else leadClassification = 'Low Priority';

  // Risk level
  let riskLevel: string;
  if (countryScore >= 85 && contactability >= 50) riskLevel = 'low';
  else if (countryScore >= 60) riskLevel = 'medium';
  else riskLevel = 'high';

  // Need description
  const needDescription = problems.length > 0
    ? `${input.businessName} has ${problems.length} identified digital gap${problems.length > 1 ? 's' : ''}: ${problems.slice(0, 2).join(', ')}.`
    : `${input.businessName} has a basic digital presence but could improve conversion.`;

  const whyTheyNeedHelp = `A ${input.category} business in ${input.country} with ${
    problems.includes('No website found') ? 'no web presence' : 'website issues'
  } is losing potential customers daily. ${bestService.pitch}.`;

  const leadScoreExplanation = `Country (${input.country}): ${countryScore}/100 | Niche (${input.category}): ${nicheScore}/100 | Problems found: ${problems.length} | Contactability: ${contactability}/100`;

  const recommendedAction = leadScore >= 70
    ? `Send personalized Instagram DM or email within 24 hours. Mention: "${problems[0] || 'website improvement'}".`
    : `Add to follow-up list. Research more contact details first.`;

  return {
    leadScore,
    usdPotentialScore,
    urgencyScore,
    leadClassification,
    recommendedService: bestService.service,
    estimatedBudgetMin: bestService.min,
    estimatedBudgetMax: bestService.max,
    detectedProblems: problems,
    needDescription,
    whyTheyNeedHelp,
    pitchAngle: bestService.pitch,
    riskLevel,
    leadScoreExplanation,
    recommendedAction,
  };
}
