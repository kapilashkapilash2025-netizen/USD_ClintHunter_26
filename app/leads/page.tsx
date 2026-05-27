'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Search, Filter, Download, Plus, ArrowUpDown } from 'lucide-react';
import clsx from 'clsx';
import { CLASSIFICATION_COLORS, TARGET_COUNTRIES, TARGET_NICHES, PIPELINE_STAGES } from '@/lib/utils/constants';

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
  status: string;
  recommendedService?: string;
  estimatedBudgetMin?: number;
  estimatedBudgetMax?: number;
  email?: string;
  instagramUrl?: string;
  createdAt: string;
}

const SCORE_COLOR = (score: number) =>
  score >= 85 ? 'text-red-600 dark:text-red-400' :
  score >= 70 ? 'text-orange-600 dark:text-orange-400' :
  score >= 50 ? 'text-yellow-600 dark:text-yellow-400' :
  'text-gray-500 dark:text-gray-400';

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterClassification, setFilterClassification] = useState('');
  const [filterCountry, setFilterCountry] = useState('');

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: '20',
      ...(search && { search }),
      ...(filterStatus && { status: filterStatus }),
      ...(filterClassification && { classification: filterClassification }),
      ...(filterCountry && { country: filterCountry }),
    });
    const res = await fetch(`/api/leads?${params}`);
    const data = await res.json();
    setLeads(data.leads || []);
    setTotal(data.total || 0);
    setLoading(false);
  }, [page, search, filterStatus, filterClassification, filterCountry]);

  useEffect(() => { fetchLeads(); }, [fetchLeads]);

  const exportLeads = (type: string) => {
    window.open(`/api/leads/export?type=${type}`, '_blank');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">All Leads</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">{total} total leads</p>
        </div>
        <div className="flex gap-3">
          <div className="relative">
            <button className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800">
              <Download className="w-4 h-4" />
              Export
            </button>
            <div className="absolute right-0 top-full mt-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-10 hidden group-hover:block">
              <button onClick={() => exportLeads('all')} className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800">All Leads (CSV)</button>
              <button onClick={() => exportLeads('hot')} className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800">Hot Leads (CSV)</button>
            </div>
          </div>
          <button onClick={() => exportLeads('all')} className="flex items-center gap-2 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800">
            <Download className="w-4 h-4" /> All CSV
          </button>
          <button onClick={() => exportLeads('hot')} className="flex items-center gap-2 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950 border-orange-200 dark:border-orange-900">
            🔥 Hot CSV
          </button>
          <Link href="/import" className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium">
            <Plus className="w-4 h-4" /> Add Leads
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="flex-1 min-w-48 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search leads..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-9 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select value={filterClassification} onChange={e => { setFilterClassification(e.target.value); setPage(1); }}
          className="px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300">
          <option value="">All Types</option>
          <option value="Hot USD Lead">🔥 Hot USD Lead</option>
          <option value="Good USD Lead">✅ Good USD Lead</option>
          <option value="Medium Lead">⚡ Medium Lead</option>
          <option value="Low Priority">🔵 Low Priority</option>
        </select>
        <select value={filterCountry} onChange={e => { setFilterCountry(e.target.value); setPage(1); }}
          className="px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300">
          <option value="">All Countries</option>
          {TARGET_COUNTRIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1); }}
          className="px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300">
          <option value="">All Stages</option>
          {PIPELINE_STAGES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-gray-400">Business</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-gray-400">Country</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-gray-400">Type</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-gray-400">Score</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-gray-400">Service</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-gray-400">Budget</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-gray-400">Stage</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-gray-400">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-32" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-20" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-24" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-12" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-40" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-20" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-20" /></td>
                    <td className="px-4 py-3"><div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-16" /></td>
                  </tr>
                ))
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-gray-400 dark:text-gray-600">
                    No leads found. <Link href="/import" className="text-blue-600 hover:underline">Import leads</Link> to get started.
                  </td>
                </tr>
              ) : (
                leads.map(lead => (
                  <tr key={lead.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900 dark:text-white">{lead.businessName}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{lead.category}{lead.city ? ` · ${lead.city}` : ''}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{lead.country}</td>
                    <td className="px-4 py-3">
                      {lead.leadClassification ? (
                        <span className={clsx('text-xs px-2 py-1 rounded-full font-medium', CLASSIFICATION_COLORS[lead.leadClassification as keyof typeof CLASSIFICATION_COLORS] || 'bg-gray-100 text-gray-600')}>
                          {lead.leadClassification}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">Not analyzed</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={clsx('font-bold', SCORE_COLOR(lead.leadScore))}>
                        {lead.leadScore > 0 ? `${lead.leadScore}` : '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400 max-w-xs truncate">
                      {lead.recommendedService || '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                      {lead.estimatedBudgetMin ? `$${lead.estimatedBudgetMin}–$${lead.estimatedBudgetMax}` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 px-2 py-1 rounded-full capitalize">
                        {lead.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/leads/${lead.id}`} className="text-blue-600 hover:underline text-sm">View</Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > 20 && (
          <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-800 flex items-center justify-between">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Showing {((page - 1) * 20) + 1}–{Math.min(page * 20, total)} of {total}
            </p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="px-3 py-1.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-800">
                Previous
              </button>
              <button onClick={() => setPage(p => p + 1)} disabled={page * 20 >= total}
                className="px-3 py-1.5 text-sm border border-gray-200 dark:border-gray-700 rounded-lg disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-800">
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
