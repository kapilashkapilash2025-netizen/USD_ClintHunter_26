'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Copy, Check, FileText, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { PACKAGES } from '@/lib/utils/constants';

interface Lead {
  id: string;
  businessName: string;
  category: string;
  country: string;
  leadScore: number;
  recommendedService?: string;
  estimatedBudgetMin?: number;
  estimatedBudgetMax?: number;
  proposalDraft?: string;
  status: string;
}

export default function ProposalsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    // Get leads that are in interested/demo_sent/proposal stage
    Promise.all([
      fetch('/api/leads?status=interested&limit=50').then(r => r.json()),
      fetch('/api/leads?status=demo_sent&limit=50').then(r => r.json()),
      fetch('/api/leads?status=hot_lead&limit=50').then(r => r.json()),
    ]).then(results => {
      const all = [...(results[0].leads || []), ...(results[1].leads || []), ...(results[2].leads || [])];
      const withProposals = all.filter(l => l.proposalDraft);
      setLeads(withProposals);
      setLoading(false);
    });
  }, []);

  function copyProposal(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
    toast.success('Proposal copied!');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">📋 Proposals</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Ready-to-send proposal drafts for interested leads</p>
      </div>

      {/* Package Templates */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
        <h2 className="font-semibold text-gray-900 dark:text-white mb-4">📦 Standard Packages</h2>
        <div className="grid grid-cols-3 gap-4">
          {PACKAGES.map(pkg => (
            <div key={pkg.name} className="border border-gray-200 dark:border-gray-700 rounded-xl p-4 hover:border-blue-300 dark:hover:border-blue-700 transition-colors">
              <p className="font-semibold text-gray-900 dark:text-white text-sm">{pkg.name}</p>
              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">${pkg.price}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">Delivery: {pkg.delivery}</p>
              <ul className="space-y-1">
                {pkg.features.map(f => (
                  <li key={f} className="text-xs text-gray-600 dark:text-gray-400 flex items-start gap-1.5">
                    <span className="text-green-500 mt-0.5">✓</span> {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Lead Proposals */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : leads.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-12 text-center">
          <FileText className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-2">No proposals ready yet</h2>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Proposals are auto-generated when you analyze leads. Move leads to &quot;Interested&quot; stage to see them here.
          </p>
          <div className="flex gap-3 justify-center">
            <Link href="/opportunities" className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">View Hot Leads</Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {leads.map(lead => (
            <div key={lead.id} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800">
                <div>
                  <p className="font-semibold text-gray-900 dark:text-white">{lead.businessName}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{lead.category} · {lead.country}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-sm font-semibold text-green-600 dark:text-green-400">
                      ${lead.estimatedBudgetMin}–${lead.estimatedBudgetMax}
                    </p>
                    <p className="text-xs text-gray-400">{lead.recommendedService}</p>
                  </div>
                  <button onClick={() => copyProposal(lead.proposalDraft!, lead.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded-lg text-sm hover:bg-blue-100 dark:hover:bg-blue-900">
                    {copied === lead.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied === lead.id ? 'Copied!' : 'Copy Proposal'}
                  </button>
                  <Link href={`/leads/${lead.id}`} className="text-sm text-blue-600 hover:underline">View Lead</Link>
                </div>
              </div>
              <pre className="px-5 py-4 text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap font-sans bg-gray-50 dark:bg-gray-800/40 max-h-64 overflow-y-auto">
                {lead.proposalDraft}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
