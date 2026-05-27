'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { PIPELINE_STAGES } from '@/lib/utils/constants';

interface Lead {
  id: string;
  businessName: string;
  category: string;
  country: string;
  leadScore: number;
  leadClassification?: string;
  estimatedBudgetMin?: number;
  estimatedBudgetMax?: number;
  status: string;
}

const VISIBLE_STAGES = PIPELINE_STAGES.filter(s =>
  ['new_lead', 'analyzed', 'hot_lead', 'message_ready', 'contacted', 'replied', 'interested', 'proposal_sent', 'won'].includes(s.id)
);

export default function PipelinePage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/leads?limit=200')
      .then(r => r.json())
      .then(d => { setLeads(d.leads || []); setLoading(false); });
  }, []);

  async function moveLeadTo(id: string, status: string) {
    await fetch(`/api/leads/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    setLeads(prev => prev.map(l => l.id === id ? { ...l, status } : l));
    toast.success('Stage updated');
  }

  const byStatus = (status: string) => leads.filter(l => l.status === status);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Pipeline</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{leads.length} total leads across all stages</p>
      </div>

      {/* Kanban */}
      <div className="overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-max">
          {VISIBLE_STAGES.map(stage => {
            const stageLeads = byStatus(stage.id);
            const revenue = stageLeads.reduce((s, l) => s + (l.estimatedBudgetMin || 0), 0);

            return (
              <div key={stage.id} className="w-60 shrink-0">
                <div className={clsx('flex items-center justify-between px-3 py-2 rounded-t-lg text-white text-xs font-semibold', stage.color)}>
                  <span>{stage.label}</span>
                  <span className="bg-white/20 px-1.5 py-0.5 rounded-full">{stageLeads.length}</span>
                </div>
                <div className="bg-gray-100 dark:bg-gray-800 rounded-b-lg p-2 min-h-32 space-y-2">
                  {stageLeads.length === 0 ? (
                    <p className="text-center text-xs text-gray-400 dark:text-gray-600 py-4">Empty</p>
                  ) : (
                    stageLeads.map(lead => (
                      <div key={lead.id} className="bg-white dark:bg-gray-900 rounded-lg p-3 border border-gray-200 dark:border-gray-700 shadow-sm">
                        <p className="font-medium text-sm text-gray-900 dark:text-white truncate">{lead.businessName}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{lead.country}</p>
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs font-semibold text-green-600 dark:text-green-400">
                            {lead.estimatedBudgetMin ? `$${lead.estimatedBudgetMin}` : '—'}
                          </span>
                          <span className="text-xs text-gray-400">{lead.leadScore > 0 ? `${lead.leadScore}` : '—'}</span>
                        </div>

                        {/* Quick move */}
                        <div className="mt-2 flex flex-wrap gap-1">
                          {PIPELINE_STAGES.filter(s => s.id !== stage.id).slice(0, 3).map(s => (
                            <button key={s.id} onClick={() => moveLeadTo(lead.id, s.id)}
                              className="text-xs px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                              → {s.label.replace(' 🏆', '')}
                            </button>
                          ))}
                        </div>
                        <Link href={`/leads/${lead.id}`} className="text-xs text-blue-600 hover:underline mt-1 block">View →</Link>
                      </div>
                    ))
                  )}
                  {stageLeads.length > 0 && revenue > 0 && (
                    <div className="text-right text-xs text-gray-400 px-1 pt-1">
                      💰 ${revenue.toLocaleString()} potential
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Summary Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
        <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Pipeline Summary</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-gray-200 dark:border-gray-800">
                <th className="pb-2 text-gray-500 dark:text-gray-400 font-semibold">Stage</th>
                <th className="pb-2 text-gray-500 dark:text-gray-400 font-semibold">Count</th>
                <th className="pb-2 text-gray-500 dark:text-gray-400 font-semibold">Potential Value</th>
                <th className="pb-2 text-gray-500 dark:text-gray-400 font-semibold">Avg Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {PIPELINE_STAGES.map(stage => {
                const stageLeads = byStatus(stage.id);
                if (stageLeads.length === 0) return null;
                const revenue = stageLeads.reduce((s, l) => s + (l.estimatedBudgetMin || 0), 0);
                const avgScore = Math.round(stageLeads.reduce((s, l) => s + l.leadScore, 0) / stageLeads.length);
                return (
                  <tr key={stage.id}>
                    <td className="py-2 text-gray-800 dark:text-gray-200">
                      <span className={clsx('w-2 h-2 rounded-full inline-block mr-2', stage.color)} />
                      {stage.label}
                    </td>
                    <td className="py-2 text-gray-600 dark:text-gray-400 font-semibold">{stageLeads.length}</td>
                    <td className="py-2 text-green-600 dark:text-green-400">${revenue.toLocaleString()}</td>
                    <td className="py-2 text-gray-600 dark:text-gray-400">{avgScore > 0 ? avgScore : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
