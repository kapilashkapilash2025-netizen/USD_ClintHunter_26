export const PIPELINE_STAGES = [
  { id: 'new_lead', label: 'New Lead', color: 'bg-slate-500' },
  { id: 'analyzed', label: 'Analyzed', color: 'bg-blue-500' },
  { id: 'hot_lead', label: 'Hot Lead', color: 'bg-orange-500' },
  { id: 'message_ready', label: 'Message Ready', color: 'bg-purple-500' },
  { id: 'contacted', label: 'Contacted', color: 'bg-yellow-500' },
  { id: 'replied', label: 'Replied', color: 'bg-teal-500' },
  { id: 'interested', label: 'Interested', color: 'bg-indigo-500' },
  { id: 'demo_sent', label: 'Demo Sent', color: 'bg-cyan-500' },
  { id: 'proposal_sent', label: 'Proposal Sent', color: 'bg-violet-500' },
  { id: 'negotiation', label: 'Negotiation', color: 'bg-amber-500' },
  { id: 'won', label: 'Won 🏆', color: 'bg-green-500' },
  { id: 'lost', label: 'Lost', color: 'bg-red-500' },
  { id: 'follow_up_later', label: 'Follow Up Later', color: 'bg-gray-500' },
] as const;

export const TARGET_COUNTRIES = [
  'United States', 'United Kingdom', 'Canada', 'Australia',
  'United Arab Emirates', 'Singapore', 'New Zealand', 'Germany',
  'Netherlands', 'Norway', 'Sweden', 'Switzerland',
];

export const TARGET_NICHES = [
  'Restaurant', 'Café', 'Hotel', 'Guest House', 'Salon', 'Spa',
  'Clinic', 'Dental Practice', 'Real Estate', 'Fitness Trainer',
  'Gym', 'Coach', 'Consultant', 'Tuition Center', 'Online Educator',
  'E-commerce', 'Event Organizer', 'Creator', 'Influencer',
  'Agency', 'Startup', 'School', 'Local Service',
];

export const SERVICES = [
  'Business Website',
  'Website Redesign',
  'QR Digital Menu',
  'Restaurant Ordering Page',
  'Hotel Direct Booking Website',
  'Salon Appointment Booking Website',
  'Gym Membership Landing Page',
  'Real Estate Listing Website',
  'Online Course Landing Page',
  'Admin Dashboard',
  'Event Result Dashboard',
  'AI Chatbot Setup',
  'Business Automation Workflow',
  'Google Sheets Automation',
  'Customer Inquiry Form System',
  'Product Catalog Website',
  'Portfolio Website',
  'Local SEO Landing Page',
];

export const LEAD_SOURCES = [
  'manual', 'csv', 'google_maps', 'instagram', 'upwork',
  'reddit', 'linkedin', 'facebook', 'website_url', 'job_post',
];

export const CLASSIFICATION_COLORS = {
  'Hot USD Lead': 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  'Good USD Lead': 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  'Medium Lead': 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  'Low Priority': 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
} as const;

export const PACKAGES = [
  {
    name: 'Starter Website Package',
    price: 149,
    features: ['1-page business website', 'Contact form', 'Mobile responsive', 'WhatsApp/contact button'],
    delivery: '2–3 days',
  },
  {
    name: 'Growth Package',
    price: 399,
    features: ['5-page website', 'Booking/contact system', 'Service pages', 'Basic SEO'],
    delivery: '5–7 days',
  },
  {
    name: 'Premium Automation Package',
    price: 799,
    features: ['Website', 'Admin dashboard', 'Booking/order system', 'Automation workflow', 'Reports'],
    delivery: '10–14 days',
  },
];
