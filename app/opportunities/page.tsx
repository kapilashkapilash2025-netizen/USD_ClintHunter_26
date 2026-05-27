'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Star, RefreshCw, ArrowRight, DollarSign, MapPin, Tag, Copy, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';

interface Lead {
  id: string;
  businessName: string;
  contactPerson?: string;
  category: string;
  country: string;
  city?: string;
  leadScore: number;
  usdPotentialScore: number;
  urgencyScore: number;
  leadClassification?: string;
  recommendedService?: string;
  estimatedBudgetMin?: number;
  estimatedBudgetMax?: number;
  detectedProblems?: string;
  needDescription?: string;
  whyTheyNeedHelp?: string;
  pitchAngle?: string;
  recommendedAction?: string;
  messageDraftInstagram?: string;
  messageDraftEmail?: string;
  email?: string;
  instagramUrl?: string;
  whatsapp?: string;
}

export default function OpportunitiesPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  async function fetchOpportunities() {
    setLoading(true);
    const res = await fetch('/api/leads?classification=Hot+USD+Lead&limit=30');
    const data = await res.json();
    setLeads(data.leads || []);
    setLoading(false);
  }

  async function generateReport() {
    setGenerating(true);
    await fetch('/api/reports/daily', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    toast.success('Daily report generated!');
    setGenerating(false);
  }

  function copyMessage(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
    toast.success('Message copied!');
  }

  useEffect(() => { fetchOpportunities(); }, []);

  const problems = (lead: Lead): string[] => {
    try { return JSON.parse(lead.detectedProblems || '[]'); } catch { return []; }
  };

  const contactMethod = (lead: Lead) =>
    lead.email ? 'Email' : lead.instagramUrl ? 'Instagram DM' : lead.whatsapp ? 'WhatsApp' : 'Website';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            🎯 Top USD Opportunities
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {leads.length} hot leads ready to contact today
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={fetchOpportunities} className="flex items-center gap-2 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
          <button onClick={generateReport} disabled={generating}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium disabled:opacity-50">
            <RefreshCw className={clsx('w-4 h-4', generating && 'animate-spin')} />
            {generating ? 'Generating...' : 'Generate Daily Report'}
          </button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Hot Leads', value: leads.length, color: 'text-red-600 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-950' },
          { label: 'Avg Budget', value: `$${Math.round(leads.reduce((s, l) => s + (l.estimatedBudgetMin || 0), 0) / Math.max(leads.length, 1))}`, color: 'text-green-600 dark:text-green-400', bg: 'bg-green-50 dark:bg-green-950' },
          { label: 'Total Potential', value: `$${leads.reduce((s, l) => s + (l.estimatedBudgetMin || 0), 0).toLocaleString()}`, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-950' },
          { label: 'Avg Lead Score', value: Math.round(leads.reduce((s, l) => s + l.leadScore, 0) / Math.max(leads.length, 1)), color: 'text-purple-600 dark:text-purple-400', bg: 'bg-purple-50 dark:bg-purple-950' },
        ].map(({ label, value, color, bg }) => (
          <div key={label} className={clsx('rounded-xl p-4 border', bg, 'border-gray-200 dark:border-gray-800')}>
            <p className={clsx('text-2xl font-bold', color)}>{value}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
          </div>
        ))}
      </div>

      {/* Opportunities List */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : leads.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-12 text-center">
          <Star className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-2">No Hot Leads Yet</h2>
          <p className="text-gray-500 dark:text-gray-400 mb-6">Import leads and run the analyzer to find your best opportunities.</p>
          <div className="flex gap-3 justify-center">
            <Link href="/import" className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">Import Leads</Link>
            <Link href="/analyze" className="px-4 py-2 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-lg text-sm hover:bg-gray-50 dark:hover:bg-gray-800">Analyze Now</Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {leads.map((lead, i) => {
            const probs = problems(lead);
            const msg = lead.messageDraftInstagram || lead.messageDraftEmail || '';
            const contact = contactMethod(lead);

            return (
              <div key={lead.id} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                {/* Header */}
                <div className="flex items-center gap-4 p-5 border-b border-gray-100 dark:border-gray-800">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center text-white font-bold text-sm shrink-0">
                    {i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-900 dark:text-white">{lead.businessName}</h3>
                    <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      <span className="flex items-center gap-1"><Tag className="w-3 h-3" />{lead.category}</span>
                      <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{lead.country}{lead.city ? `, ${lead.city}` : ''}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-center">
                      <p className="text-lg font-bold text-red-600 dark:text-red-400">{lead.leadScore}</p>
                      <p className="text-xs text-gray-400">Score</p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-semibold text-green-600 dark:text-green-400">
                        ${lead.estimatedBudgetMin}–${lead.estimatedBudgetMax}
                      </p>
                      <p className="text-xs text-gray-400">Budget</p>
                    </div>
                  </div>
                </div>

                {/* Body */}
                <div className="p-5 grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1 font-medium uppercase tracking-wider">Problems</p>
                    <ul className="space-y-1">
                      {probs.slice(0, 3).map((p: string, pi: number) => (
                        <li key={pi} className="text-sm text-red-700 dark:text-red-400 flex items-start gap-1.5">
                          <span className="mt-0.5">⚠</span> {p}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1 font-medium uppercase tracking-wider">Service</p>
                    <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{lead.recommendedService}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">{lead.pitchAngle}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1 font-medium uppercase tracking-wider">Next Action</p>
                    <p className="text-sm text-blue-700 dark:text-blue-300">{lead.recommendedAction}</p>
                    <span className="inline-block mt-2 text-xs bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">
                      Via: {contact}
                    </span>
                  </div>
                </div>

                {/* Message Preview */}
                {msg && (
                  <div className="px-5 pb-5">
                    <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-medium text-gray-600 dark:text-gray-400">📝 Personalized Message Draft</p>
                        <button
                          onClick={() => copyMessage(msg, lead.id)}
                          className="flex items-center gap-1 text-xs text-blue-600 hover:underline"
                        >
                          {copied === lead.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copied === lead.id ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                      <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-3 whitespace-pre-line">{msg}</p>
                    </div>
                  </div>
                )}

                {/* Footer */}
                <div className="flex items-center justify-between px-5 py-3 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-gray-800">
                  <div className="flex gap-2">
                    {lead.instagramUrl && <a href={lead.instagramUrl} target="_blank" rel="noopener noreferrer" className="text-xs px-2 py-1 bg-pink-50 dark:bg-pink-950 text-pink-700 dark:text-pink-300 rounded-full">Instagram</a>}
                    {lead.email && <span className="text-xs px-2 py-1 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded-full">{lead.email}</span>}
                  </div>
                  <Link href={`/leads/${lead.id}`} className="flex items-center gap-1 text-sm text-blue-600 hover:underline">
                    Full profile <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
