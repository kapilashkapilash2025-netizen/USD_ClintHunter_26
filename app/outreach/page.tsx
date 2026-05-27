'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Mail, Send, Inbox, Clock, CheckCircle2, XCircle,
  TrendingUp, AlertTriangle, RefreshCw, FileText, Users
} from 'lucide-react';
import toast from 'react-hot-toast';
import LeadAssessmentPanel from '@/components/lead-assessment-panel';

interface OutreachStats {
  pendingDrafts: number;
  approvedDrafts: number;
  sentToday: number;
  unprocessedReplies: number;
  dueTasks: number;
  interestedLeads: number;
  totalSentAllTime: number;
  dailyLimit: number;
}

interface DailyReport {
  date: string;
  draftsCreated: number;
  draftsApproved: number;
  emailsSent: number;
  repliesReceived: number;
  interestedReplies: number;
  notInterested: number;
  followUpsDue: number;
  potentialRevenue: number;
}

export default function OutreachPage() {
  const [stats, setStats] = useState<OutreachStats | null>(null);
  const [report, setReport] = useState<DailyReport | null>(null);
  const [generating, setGenerating] = useState(false);
  const [loadingFollowUps, setLoadingFollowUps] = useState(false);

  const fetchStats = useCallback(async () => {
    try {
      const [draftsRes, sentRes, repliesRes, tasksRes, settingsRes] = await Promise.all([
        fetch('/api/outreach/drafts?status=pending&limit=1'),
        fetch('/api/outreach/drafts?status=sent&limit=1'),
        fetch('/api/outreach/replies?processed=false&limit=1'),
        fetch('/api/outreach/followups?status=pending&limit=1'),
        fetch('/api/outreach/settings'),
      ]);

      const [draftsData, sentData, repliesData, tasksData, settingsData] = await Promise.all([
        draftsRes.json(),
        sentRes.json(),
        repliesRes.json(),
        tasksRes.json(),
        settingsRes.json(),
      ]);

      const approvedRes = await fetch('/api/outreach/drafts?status=approved&limit=1');
      const approvedData = await approvedRes.json();

      setStats({
        pendingDrafts: draftsData.total || 0,
        approvedDrafts: approvedData.total || 0,
        sentToday: 0, // computed from report
        unprocessedReplies: repliesData.total || 0,
        dueTasks: tasksData.total || 0,
        interestedLeads: 0,
        totalSentAllTime: sentData.total || 0,
        dailyLimit: settingsData.settings?.dailySendLimit || 20,
      });
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  }, []);

  const fetchReport = useCallback(async () => {
    try {
      const res = await fetch('/api/outreach/report');
      const data = await res.json();
      setReport(data.report);
      if (data.report) {
        setStats(prev => prev ? { ...prev, sentToday: data.report.emailsSent } : prev);
      }
    } catch (err) {
      console.error('Failed to fetch report:', err);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    fetchReport();
  }, [fetchStats, fetchReport]);

  async function handleGenerateDrafts() {
    setGenerating(true);
    try {
      const res = await fetch('/api/outreach/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generateAll: true }),
      });
      const data = await res.json();
      if (data.generated > 0) {
        toast.success(`Generated ${data.generated} draft${data.generated !== 1 ? 's' : ''}`);
        fetchStats();
      } else {
        toast('No new drafts to generate — all hot/good leads already have drafts');
      }
    } catch {
      toast.error('Failed to generate drafts');
    } finally {
      setGenerating(false);
    }
  }

  async function handleGenerateFollowUps() {
    setLoadingFollowUps(true);
    try {
      const res = await fetch('/api/outreach/followups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generateDue: true }),
      });
      const data = await res.json();
      if (data.generated > 0) {
        toast.success(`Generated ${data.generated} follow-up draft${data.generated !== 1 ? 's' : ''}`);
        fetchStats();
      } else {
        toast('No follow-ups due yet');
      }
    } catch {
      toast.error('Failed to generate follow-ups');
    } finally {
      setLoadingFollowUps(false);
    }
  }

  const replyRate = report && report.emailsSent > 0
    ? Math.round((report.repliesReceived / report.emailsSent) * 100)
    : 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Email Outreach</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            Manage your personalized outreach pipeline — drafts, sends, and replies
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleGenerateFollowUps}
            disabled={loadingFollowUps}
            className="flex items-center gap-2 px-4 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition"
          >
            {loadingFollowUps ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
            Generate Follow-ups
          </button>
          <button
            onClick={handleGenerateDrafts}
            disabled={generating}
            className="flex items-center gap-2 px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition font-medium"
          >
            {generating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            Generate Drafts
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          icon={<FileText className="w-5 h-5 text-yellow-500" />}
          label="Pending Drafts"
          value={stats?.pendingDrafts ?? '—'}
          bg="bg-yellow-50 dark:bg-yellow-900/20"
          href="/outreach/drafts?status=pending"
        />
        <StatCard
          icon={<CheckCircle2 className="w-5 h-5 text-green-500" />}
          label="Approved & Ready"
          value={stats?.approvedDrafts ?? '—'}
          bg="bg-green-50 dark:bg-green-900/20"
          href="/outreach/drafts?status=approved"
        />
        <StatCard
          icon={<Send className="w-5 h-5 text-blue-500" />}
          label={`Sent Today / ${stats?.dailyLimit ?? '?'}`}
          value={report?.emailsSent ?? 0}
          bg="bg-blue-50 dark:bg-blue-900/20"
          href="/outreach/sent"
        />
        <StatCard
          icon={<Inbox className="w-5 h-5 text-purple-500" />}
          label="Unread Replies"
          value={stats?.unprocessedReplies ?? '—'}
          bg="bg-purple-50 dark:bg-purple-900/20"
          href="/outreach/replies"
          urgent={Boolean(stats && stats.unprocessedReplies > 0)}
        />
      </div>

      {/* ── Smart Lead Assessment ─────────────────────────────────── */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
        <LeadAssessmentPanel />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Today's report */}
        <div className="md:col-span-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{"Today's Activity"}</h2>
            <button
              onClick={fetchReport}
              className="text-xs text-gray-400 hover:text-blue-500 flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> Refresh
            </button>
          </div>

          {report ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <ReportStat label="Drafts Created" value={report.draftsCreated} color="text-gray-700 dark:text-gray-300" />
              <ReportStat label="Emails Sent" value={report.emailsSent} color="text-blue-600" />
              <ReportStat label="Replies" value={report.repliesReceived} color="text-purple-600" />
              <ReportStat label="Interested 🔥" value={report.interestedReplies} color="text-green-600" />
              <ReportStat label="Reply Rate" value={`${replyRate}%`} color="text-gray-700 dark:text-gray-300" />
              <ReportStat label="Not Interested" value={report.notInterested} color="text-red-500" />
              <ReportStat label="Follow-ups Due" value={report.followUpsDue} color="text-orange-500" />
              <ReportStat label="Potential $" value={`$${report.potentialRevenue}`} color="text-green-600" />
            </div>
          ) : (
            <div className="text-center py-6 text-gray-400 text-sm">No activity recorded yet today</div>
          )}
        </div>

        {/* Quick actions */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Quick Actions</h2>
          <div className="space-y-2">
            {[
              { label: '📋 Review Draft Queue', href: '/outreach/drafts', desc: 'Approve or edit pending drafts' },
              { label: '📬 Check Replies', href: '/outreach/replies', desc: 'Classify and act on replies' },
              { label: '⏰ Follow-up Queue', href: '/outreach/followups', desc: 'Tasks due for follow-up' },
              { label: '📊 Sent History', href: '/outreach/sent', desc: 'All sent emails and status' },
              { label: '⚙️ Email Settings', href: '/settings/email', desc: 'Configure provider and limits' },
            ].map(item => (
              <Link
                key={item.href}
                href={item.href}
                className="block px-3 py-2.5 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition group"
              >
                <div className="text-sm font-medium text-gray-800 dark:text-gray-200 group-hover:text-blue-600">{item.label}</div>
                <div className="text-xs text-gray-400 mt-0.5">{item.desc}</div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Workflow guide */}
      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800 p-6">
        <h2 className="text-base font-semibold text-blue-900 dark:text-blue-300 mb-3">📋 Daily Outreach Workflow</h2>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-sm">
          {[
            { step: '1', label: 'Assess Leads', desc: 'See who NEEDS your service (YES/MAYBE/NO) and who CAN PAY in USD (HIGH/MEDIUM/LOW)' },
            { step: '2', label: 'Generate Drafts', desc: 'Click "Generate Drafts for All" — personalized emails for every qualifying lead' },
            { step: '3', label: 'Review & Approve', desc: 'Open the Drafts tab, read each email, then Approve, Edit, or Skip' },
            { step: '4', label: 'Send', desc: 'Click Send on approved drafts — all 5 safety checks must pass first' },
            { step: '5', label: 'Track Replies', desc: 'Check replies, classify them, and generate follow-up drafts for interested leads' },
          ].map(item => (
            <div key={item.step} className="flex gap-3">
              <div className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center flex-shrink-0 font-bold mt-0.5">
                {item.step}
              </div>
              <div>
                <div className="font-medium text-blue-900 dark:text-blue-200">{item.label}</div>
                <div className="text-blue-700 dark:text-blue-400 text-xs mt-0.5 leading-relaxed">{item.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon, label, value, bg, href, urgent
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  bg: string;
  href: string;
  urgent?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`${bg} rounded-xl p-4 border ${urgent ? 'border-purple-300 dark:border-purple-700 ring-2 ring-purple-400' : 'border-gray-200 dark:border-gray-700'} hover:shadow-md transition block`}
    >
      <div className="flex items-center gap-2 mb-2">{icon}</div>
      <div className="text-2xl font-bold text-gray-900 dark:text-white">{value}</div>
      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">{label}</div>
    </Link>
  );
}

function ReportStat({ label, value, color }: { label: string; value: number | string; color: string }) {
  return (
    <div className="text-center">
      <div className={`text-xl font-bold ${color}`}>{value}</div>
      <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{label}</div>
    </div>
  );
}
