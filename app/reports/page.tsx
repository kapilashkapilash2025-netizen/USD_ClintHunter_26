'use client';

import { useEffect, useState } from 'react';
import { Download, RefreshCw, Calendar, TrendingUp, DollarSign, Star } from 'lucide-react';
import { format } from '@/lib/utils/date';
import toast from 'react-hot-toast';
import { calculateRevenueProjection } from '@/lib/reports/daily-report';

interface DailyReport {
  date: string;
  totalLeads: number;
  totalAnalyzed: number;
  hotLeads: number;
  goodLeads: number;
  messagesReady: number;
  followUpsDue: number;
  repliesReceived: number;
  proposalsSent: number;
  clientsWon: number;
  potentialRevenue: number;
  actualRevenue: number;
  reportMarkdown?: string;
  top3Opportunities?: string;
  top3OpportunitiesParsed?: unknown[];
}

export default function ReportsPage() {
  const [report, setReport] = useState<DailyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [avgProjectValue, setAvgProjectValue] = useState(400);
  const [closeRate, setCloseRate] = useState(3);
  const [dailyLeads, setDailyLeads] = useState(30);

  useEffect(() => {
    fetch('/api/reports/daily')
      .then(r => r.json())
      .then(d => { setReport(d); setLoading(false); });
  }, []);

  async function generateReport() {
    setGenerating(true);
    const res = await fetch('/api/reports/daily', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: format(new Date(), 'yyyy-MM-dd') }),
    });
    const data = await res.json();
    setReport(data);
    setGenerating(false);
    toast.success('Report generated!');
  }

  function downloadMarkdown() {
    if (!report?.reportMarkdown) return;
    const blob = new Blob([report.reportMarkdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `usd-client-report-${report.date}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Report downloaded!');
  }

  const projection = calculateRevenueProjection({ avgProjectValue, closeRate, dailyLeads });

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">📊 Reports</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Daily USD client opportunity report</p>
        </div>
        <div className="flex gap-3">
          {report?.reportMarkdown && (
            <button onClick={downloadMarkdown} className="flex items-center gap-2 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">
              <Download className="w-4 h-4" /> Download MD
            </button>
          )}
          <button onClick={generateReport} disabled={generating}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium disabled:opacity-50">
            <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Generating...' : 'Generate Today\'s Report'}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : (
        <>
          {/* Today Stats */}
          {report && (
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
              <div className="flex items-center gap-2 mb-5">
                <Calendar className="w-5 h-5 text-blue-600" />
                <h2 className="font-semibold text-gray-900 dark:text-white">Report for {report.date}</h2>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Total Leads', value: report.totalLeads, icon: '📋' },
                  { label: 'Analyzed', value: report.totalAnalyzed, icon: '🔬' },
                  { label: 'Hot Leads 🔥', value: report.hotLeads, icon: '⭐' },
                  { label: 'Good Leads', value: report.goodLeads, icon: '✅' },
                  { label: 'Messages Ready', value: report.messagesReady, icon: '📝' },
                  { label: 'Follow-ups Due', value: report.followUpsDue, icon: '⏰' },
                  { label: 'Clients Won', value: report.clientsWon, icon: '🏆' },
                  { label: 'Potential Revenue', value: `$${(report.potentialRevenue || 0).toLocaleString()}`, icon: '💰' },
                ].map(({ label, value, icon }) => (
                  <div key={label} className="p-4 bg-gray-50 dark:bg-gray-800 rounded-xl text-center">
                    <p className="text-2xl mb-1">{icon}</p>
                    <p className="text-xl font-bold text-gray-900 dark:text-white">{value}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Revenue Calculator */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
            <div className="flex items-center gap-2 mb-5">
              <DollarSign className="w-5 h-5 text-green-600" />
              <h2 className="font-semibold text-gray-900 dark:text-white">💰 $500/Day Revenue Calculator</h2>
            </div>
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div>
                <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Avg Project Value ($)</label>
                <input type="number" value={avgProjectValue} onChange={e => setAvgProjectValue(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Close Rate (%)</label>
                <input type="number" value={closeRate} min={1} max={100} onChange={e => setCloseRate(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Daily Leads Target</label>
                <input type="number" value={dailyLeads} onChange={e => setDailyLeads(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-gradient-to-r from-blue-50 to-green-50 dark:from-blue-950 dark:to-green-950 rounded-xl p-5">
              {[
                { label: 'Leads for 1 client', value: projection.leadsNeeded },
                { label: 'Messages needed', value: projection.messagesNeeded },
                { label: 'Days to first $500', value: projection.daysToFirst500 },
                { label: 'Monthly revenue', value: `$${projection.expectedMonthlyRevenue.toLocaleString()}` },
              ].map(({ label, value }) => (
                <div key={label} className="text-center">
                  <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{value}</p>
                  <p className="text-sm text-blue-600 dark:text-blue-400">{label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Markdown Report Preview */}
          {report?.reportMarkdown && (
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
              <h2 className="font-semibold text-gray-900 dark:text-white mb-4">📄 Full Report Preview</h2>
              <pre className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap font-mono bg-gray-50 dark:bg-gray-800 rounded-lg p-4 max-h-96 overflow-y-auto">
                {report.reportMarkdown}
              </pre>
            </div>
          )}
        </>
      )}
    </div>
  );
}
