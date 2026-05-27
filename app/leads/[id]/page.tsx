'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft, Globe, Instagram, Mail, Phone, MessageSquare,
  Linkedin, Copy, Check, Zap, Star, DollarSign, AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { PIPELINE_STAGES, CLASSIFICATION_COLORS } from '@/lib/utils/constants';

interface LeadDetail {
  id: string;
  businessName: string;
  contactPerson?: string | null;
  category: string;
  country: string;
  city?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  websiteUrl?: string | null;
  instagramUrl?: string | null;
  facebookUrl?: string | null;
  linkedinUrl?: string | null;
  source: string;
  leadScore: number;
  usdPotentialScore: number;
  urgencyScore: number;
  leadClassification?: string | null;
  recommendedService?: string | null;
  estimatedBudgetMin?: number | null;
  estimatedBudgetMax?: number | null;
  detectedProblems?: string | null;
  needDescription?: string | null;
  whyTheyNeedHelp?: string | null;
  pitchAngle?: string | null;
  riskLevel?: string | null;
  leadScoreExplanation?: string | null;
  recommendedAction?: string | null;
  messageDraftInstagram?: string | null;
  messageDraftEmail?: string | null;
  messageDraftWhatsApp?: string | null;
  messageDraftLinkedIn?: string | null;
  followUpMessage1?: string | null;
  followUpMessage2?: string | null;
  followUpMessage3?: string | null;
  proposalDraft?: string | null;
  status: string;
  notes?: string | null;
  emailStatus?: string | null;
  replyStatus?: string | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function LeadDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/leads/${id}`)
      .then(r => r.json())
      .then(d => { setLead(d); setLoading(false); });
  }, [id]);

  async function analyze() {
    setAnalyzing(true);
    const res = await fetch('/api/leads/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId: id }),
    });
    const updated = await res.json();
    setLead(updated);
    setAnalyzing(false);
    toast.success('Lead analyzed successfully!');
  }

  async function updateStatus(status: string) {
    const res = await fetch(`/api/leads/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    const updated = await res.json();
    setLead(updated);
    toast.success(`Status updated to: ${status.replace(/_/g, ' ')}`);
  }

  function copyText(text: string, key: string) {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
    toast.success('Copied to clipboard!');
  }

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>;
  if (!lead) return <div className="text-center py-12">Lead not found</div>;

  const problems = (() => { try { return JSON.parse(String(lead.detectedProblems || '[]')); } catch { return []; } })();
  const classification = String(lead.leadClassification || '');

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Back */}
      <div className="flex items-center gap-4">
        <button onClick={() => router.back()} className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="flex-1" />
        <button
          onClick={analyze}
          disabled={analyzing}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
        >
          <Zap className={clsx('w-4 h-4', analyzing && 'animate-spin')} />
          {analyzing ? 'Analyzing...' : 'Analyze Lead'}
        </button>
      </div>

      {/* Header Card */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">{String(lead.businessName)}</h1>
            <p className="text-gray-500 dark:text-gray-400">{String(lead.category)} · {String(lead.country)}{lead.city ? ` · ${String(lead.city)}` : ''}</p>
          </div>
          <div className="text-right">
            {classification && (
              <span className={clsx('text-sm px-3 py-1 rounded-full font-medium', CLASSIFICATION_COLORS[classification as keyof typeof CLASSIFICATION_COLORS])}>
                {classification}
              </span>
            )}
          </div>
        </div>

        {/* Scores */}
        <div className="grid grid-cols-3 gap-4 mb-4">
          {[
            { label: 'Lead Score', value: lead.leadScore, icon: Star, color: 'text-blue-600 dark:text-blue-400' },
            { label: 'USD Potential', value: lead.usdPotentialScore, icon: DollarSign, color: 'text-green-600 dark:text-green-400' },
            { label: 'Urgency', value: lead.urgencyScore, icon: AlertTriangle, color: 'text-orange-600 dark:text-orange-400' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="text-center p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <Icon className={clsx('w-5 h-5 mx-auto mb-1', color)} />
              <p className={clsx('text-2xl font-bold', color)}>{String(value || 0)}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
            </div>
          ))}
        </div>

        {/* Contact Links */}
        <div className="flex flex-wrap gap-2">
          {lead.websiteUrl && <a href={String(lead.websiteUrl)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 dark:bg-gray-800 rounded-lg text-sm hover:bg-gray-200 dark:hover:bg-gray-700"><Globe className="w-3.5 h-3.5" /> Website</a>}
          {lead.instagramUrl && <a href={String(lead.instagramUrl)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 px-3 py-1.5 bg-pink-50 dark:bg-pink-950 text-pink-700 dark:text-pink-300 rounded-lg text-sm"><Instagram className="w-3.5 h-3.5" /> Instagram</a>}
          {lead.email && <a href={`mailto:${lead.email}`} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded-lg text-sm"><Mail className="w-3.5 h-3.5" /> Email</a>}
          {lead.phone && <span className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 dark:bg-gray-800 rounded-lg text-sm"><Phone className="w-3.5 h-3.5" /> {String(lead.phone)}</span>}
          {lead.linkedinUrl && <a href={String(lead.linkedinUrl)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded-lg text-sm"><Linkedin className="w-3.5 h-3.5" /> LinkedIn</a>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Analysis */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">AI Analysis</h2>
          {lead.needDescription ? (
            <div className="space-y-3">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Problems Detected</p>
                {problems.length > 0 ? (
                  <ul className="space-y-1">
                    {problems.map((p: string, i: number) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                        <span className="text-red-500 mt-0.5">•</span> {p}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-gray-400">No problems detected</p>}
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Recommended Service</p>
                <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{String(lead.recommendedService || '—')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Estimated Budget</p>
                <p className="text-sm font-bold text-green-600 dark:text-green-400">
                  ${String(lead.estimatedBudgetMin || 0)}–${String(lead.estimatedBudgetMax || 0)}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Pitch Angle</p>
                <p className="text-sm text-gray-700 dark:text-gray-300">{String(lead.pitchAngle || '—')}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Next Action</p>
                <p className="text-sm text-blue-700 dark:text-blue-300">{String(lead.recommendedAction || '—')}</p>
              </div>
            </div>
          ) : (
            <div className="text-center py-6">
              <Zap className="w-8 h-8 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
              <p className="text-sm text-gray-400">Not analyzed yet</p>
              <button onClick={analyze} className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">Analyze Now</button>
            </div>
          )}
        </div>

        {/* Pipeline Status */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Pipeline Stage</h2>
          <div className="space-y-1.5">
            {PIPELINE_STAGES.map(stage => (
              <button
                key={stage.id}
                onClick={() => updateStatus(stage.id)}
                className={clsx(
                  'w-full text-left px-3 py-2 rounded-lg text-sm transition-colors',
                  lead.status === stage.id
                    ? 'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-medium border border-blue-200 dark:border-blue-800'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                )}
              >
                {lead.status === stage.id && '✓ '}{stage.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Message Drafts */}
      {lead.messageDraftInstagram && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">📝 Outreach Messages</h2>
          <div className="space-y-4">
            {[
              { key: 'instagram', label: '📸 Instagram DM', content: lead.messageDraftInstagram },
              { key: 'email', label: '📧 Email', content: lead.messageDraftEmail },
              { key: 'whatsapp', label: '💬 WhatsApp', content: lead.messageDraftWhatsApp },
              { key: 'linkedin', label: '🔗 LinkedIn', content: lead.messageDraftLinkedIn },
              { key: 'followup1', label: '⏰ Follow-up 1 (Day 1)', content: lead.followUpMessage1 },
              { key: 'followup2', label: '⏰ Follow-up 2 (Day 3)', content: lead.followUpMessage2 },
              { key: 'followup3', label: '⏰ Follow-up 3 (Day 7)', content: lead.followUpMessage3 },
            ].filter(m => m.content).map(({ key, label, content }) => (
              <div key={key} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 bg-gray-50 dark:bg-gray-800">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{label}</p>
                  <button
                    onClick={() => copyText(String(content), key)}
                    className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {copied === key ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied === key ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <pre className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap font-sans">{String(content)}</pre>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Proposal Draft */}
      {lead.proposalDraft && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">📋 Proposal Draft</h2>
            <button onClick={() => copyText(String(lead.proposalDraft), 'proposal')} className="flex items-center gap-1.5 text-sm text-blue-600 hover:underline">
              {copied === 'proposal' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied === 'proposal' ? 'Copied!' : 'Copy Proposal'}
            </button>
          </div>
          <pre className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap font-sans bg-gray-50 dark:bg-gray-800 rounded-lg p-4 max-h-96 overflow-y-auto">
            {String(lead.proposalDraft)}
          </pre>
        </div>
      )}
    </div>
  );
}
