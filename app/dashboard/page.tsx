'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users, Zap, Star, MessageSquare, Bell, Trophy,
  DollarSign, TrendingUp, AlertCircle, ArrowRight, RefreshCw,
} from 'lucide-react';
import clsx from 'clsx';
import { CLASSIFICATION_COLORS } from '@/lib/utils/constants';

interface Stats {
  totalLeads: number;
  leadsToday: number;
  hotLeads: number;
  goodLeads: number;
  messagesReady: number;
  contacted: number;
  replied: number;
  interested: number;
  proposalsSent: number;
  won: number;
  lost: number;
  followUpsDue: number;
  potentialRevenue: number;
  actualRevenue: number;
}

interface Opportunity {
  id: string;
  businessName: string;
  country: string;
  category: string;
  detectedProblem: string;
  recommendedService: string;
  estimatedBudgetMin: number;
  estimatedBudgetMax: number;
  contactMethod: string;
  whyContactThis: string;
  nextAction: string;
  leadScore: number;
}

function StatCard({
  label, value, icon: Icon, color, href, suffix = '',
}: {
  label: string; value: number | string; icon: React.ElementType;
  color: string; href?: string; suffix?: string;
}) {
  const content = (
    <div className={clsx('bg-white dark:bg-gray-900 rounded-xl p-5 border border-gray-200 dark:border-gray-800 hover:shadow-md transition-shadow', href && 'cursor-pointer')}>
      <div className="flex items-center justify-between mb-3">
        <div className={clsx('w-10 h-10 rounded-lg flex items-center justify-center', color)}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        {href && <ArrowRight className="w-4 h-4 text-gray-400" />}
      </div>
      <p className="text-2xl font-bold text-gray-900 dark:text-white">
        {suffix}{typeof value === 'number' ? value.toLocaleString() : value}
      </p>
      <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{label}</p>
    </div>
  );
  return href ? <Link href={href}>{content}</Link> : content;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);

  async function fetchData() {
    setLoading(true);
    try {
      const [statsRes, reportRes] = await Promise.all([
        fetch('/api/stats'),
        fetch('/api/reports/daily'),
      ]);
      const statsData = await statsRes.json();
      const reportData = await reportRes.json();
      setStats(statsData);
      if (reportData.top3OpportunitiesParsed) {
        setOpportunities(reportData.top3OpportunitiesParsed);
      } else if (reportData.top3Opportunities) {
        try { setOpportunities(JSON.parse(reportData.top3Opportunities)); } catch {}
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function generateReport() {
    setReportLoading(true);
    await fetch('/api/reports/daily', { method: 'POST', body: JSON.stringify({}) });
    await fetchData();
    setReportLoading(false);
  }

  useEffect(() => { fetchData(); }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{today}</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={generateReport}
            disabled={reportLoading}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            <RefreshCw className={clsx('w-4 h-4', reportLoading && 'animate-spin')} />
            {reportLoading ? 'Generating...' : 'Generate Daily Report'}
          </button>
        </div>
      </div>

      {/* Daily Goal Banner */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl p-5 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-blue-100 text-sm font-medium">Daily Goal</p>
            <p className="text-xl font-bold mt-0.5">Find 100 leads → Analyze → Select 20–30 hot → Send 3 serious opportunities</p>
          </div>
          <div className="text-right">
            <p className="text-blue-200 text-sm">Potential Revenue</p>
            <p className="text-2xl font-bold">${stats?.potentialRevenue?.toLocaleString() || '0'}</p>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4">Lead Pipeline</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <StatCard label="Total Leads" value={stats?.totalLeads || 0} icon={Users} color="bg-blue-500" href="/leads" />
          <StatCard label="Added Today" value={stats?.leadsToday || 0} icon={TrendingUp} color="bg-cyan-500" href="/leads" />
          <StatCard label="Hot USD Leads 🔥" value={stats?.hotLeads || 0} icon={Star} color="bg-red-500" href="/opportunities" />
          <StatCard label="Good USD Leads" value={stats?.goodLeads || 0} icon={Zap} color="bg-orange-500" href="/opportunities" />
          <StatCard label="Messages Ready" value={stats?.messagesReady || 0} icon={MessageSquare} color="bg-purple-500" href="/messages" />
          <StatCard label="Contacted" value={stats?.contacted || 0} icon={ArrowRight} color="bg-yellow-500" href="/pipeline" />
          <StatCard label="Replied" value={stats?.replied || 0} icon={Bell} color="bg-teal-500" href="/pipeline" />
          <StatCard label="Interested" value={stats?.interested || 0} icon={AlertCircle} color="bg-indigo-500" href="/pipeline" />
          <StatCard label="Proposals Sent" value={stats?.proposalsSent || 0} icon={AlertCircle} color="bg-violet-500" href="/proposals" />
          <StatCard label="Won 🏆" value={stats?.won || 0} icon={Trophy} color="bg-green-500" href="/pipeline" />
          <StatCard label="Potential Revenue" value={stats?.potentialRevenue || 0} icon={DollarSign} color="bg-emerald-500" suffix="$" />
          <StatCard label="Follow-ups Due" value={stats?.followUpsDue || 0} icon={Bell} color="bg-amber-500" href="/pipeline" />
        </div>
      </div>

      {/* Top 3 Opportunities */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            {"🎯 Today's Top 3 Client Opportunities"}
          </h2>
          <Link href="/opportunities" className="text-sm text-blue-600 hover:underline flex items-center gap-1">
            View all <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {opportunities.length === 0 ? (
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-8 text-center">
            <Star className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <p className="text-gray-500 dark:text-gray-400 font-medium">No opportunities yet</p>
            <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Import leads and run analysis to see your top opportunities</p>
            <div className="flex gap-3 justify-center mt-4">
              <Link href="/import" className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
                Import Leads
              </Link>
              <Link href="/analyze" className="px-4 py-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium hover:bg-gray-200 dark:hover:bg-gray-700">
                Analyze Leads
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-4">
            {opportunities.map((opp, i) => (
              <div key={opp.id || i} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-700 dark:text-blue-300 font-bold text-sm">
                      {i + 1}
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 dark:text-white">{opp.businessName}</h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{opp.category} · {opp.country}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-green-600 dark:text-green-400">
                      ${opp.estimatedBudgetMin}–${opp.estimatedBudgetMax}
                    </p>
                    <p className="text-xs text-gray-400">Score: {opp.leadScore}/100</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm mb-3">
                  <div>
                    <p className="text-gray-500 dark:text-gray-400 text-xs">Problem</p>
                    <p className="text-gray-800 dark:text-gray-200 font-medium">{opp.detectedProblem}</p>
                  </div>
                  <div>
                    <p className="text-gray-500 dark:text-gray-400 text-xs">Recommended Service</p>
                    <p className="text-gray-800 dark:text-gray-200 font-medium">{opp.recommendedService}</p>
                  </div>
                </div>

                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3 mb-3">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Why contact: </p>
                  <p className="text-sm text-gray-700 dark:text-gray-300">{opp.whyContactThis}</p>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 px-2 py-1 rounded-full">
                    Contact via: {opp.contactMethod}
                  </span>
                  <Link
                    href={`/leads/${opp.id}`}
                    className="text-sm text-blue-600 hover:underline flex items-center gap-1"
                  >
                    View & Message <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
