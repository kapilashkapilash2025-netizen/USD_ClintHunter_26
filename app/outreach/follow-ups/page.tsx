'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Mail, MessageSquare, Clock, Calendar, ThumbsUp,
  Pause, XCircle, Ban, RefreshCw, Copy, Eye, Send,
  CheckCircle2, ChevronDown, ChevronUp, Filter, Zap,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';

// ── Types ──────────────────────────────────────────────────────────────────────

interface LeadInfo {
  id: string;
  businessName: string;
  contactPerson: string | null;
  category: string;
  country: string;
  city: string | null;
  email: string | null;
  leadScore: number;
  leadClassification: string | null;
  estimatedBudgetMin: number | null;
  estimatedBudgetMax: number | null;
  doNotContact: boolean;
  emailStatus: string | null;
  replyStatus: string | null;
  lastEmailSentAt: string | null;
  source: string;
}

interface ContactStateRow {
  id: string;
  leadId: string;
  currentStatus: string;
  lastContactedAt: string | null;
  nextFollowUpAt: string | null;
  followUpCount: number;
  maxFollowUps: number;
  doNotContact: boolean;
  stopReason: string | null;
  lead: LeadInfo;
}

interface Stats {
  totalSent: number;
  awaitingReply: number;
  followUpsDue: number;
  followUpsScheduled: number;
  interested: number;
  maybeLater: number;
  notInterested: number;
  doNotContact: number;
}

// ── Constants ──────────────────────────────────────────────────────────────────

const CONTACT_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  new:                 { label: 'New',               color: 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400' },
  drafted:             { label: 'Drafted',            color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300' },
  approved:            { label: 'Approved',           color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' },
  sent:                { label: 'Sent',               color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
  follow_up_due:       { label: 'Follow-up Due',      color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' },
  replied_interested:  { label: 'Interested',         color: 'bg-green-200 text-green-800 dark:bg-green-900/50 dark:text-green-200' },
  replied_maybe_later: { label: 'Maybe Later',        color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' },
  not_interested:      { label: 'Not Interested',     color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
  do_not_contact:      { label: 'Do Not Contact',     color: 'bg-red-200 text-red-800 dark:bg-red-900/50 dark:text-red-200' },
  closed:              { label: 'Closed',             color: 'bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-400' },
};

const STAT_CARDS = [
  { key: 'totalSent',          icon: Mail,           label: 'Total Sent',         color: 'text-blue-600 dark:text-blue-400',    bg: 'bg-blue-50 dark:bg-blue-900/20' },
  { key: 'awaitingReply',      icon: Clock,          label: 'Awaiting Reply',      color: 'text-yellow-600 dark:text-yellow-300', bg: 'bg-yellow-50 dark:bg-yellow-900/20' },
  { key: 'followUpsDue',       icon: Zap,            label: 'Due Now',            color: 'text-orange-600 dark:text-orange-300', bg: 'bg-orange-50 dark:bg-orange-900/20' },
  { key: 'followUpsScheduled', icon: Calendar,       label: 'Scheduled',          color: 'text-indigo-600 dark:text-indigo-300', bg: 'bg-indigo-50 dark:bg-indigo-900/20' },
  { key: 'interested',         icon: ThumbsUp,       label: 'Interested',         color: 'text-green-600 dark:text-green-400',  bg: 'bg-green-50 dark:bg-green-900/20' },
  { key: 'maybeLater',         icon: Pause,          label: 'Maybe Later',        color: 'text-purple-600 dark:text-purple-300', bg: 'bg-purple-50 dark:bg-purple-900/20' },
  { key: 'notInterested',      icon: XCircle,        label: 'Not Interested',     color: 'text-red-500 dark:text-red-400',      bg: 'bg-red-50 dark:bg-red-900/20' },
  { key: 'doNotContact',       icon: Ban,            label: 'Do Not Contact',     color: 'text-gray-500 dark:text-gray-400',    bg: 'bg-gray-100 dark:bg-gray-700' },
] as const;

const FILTERS = [
  { v: 'all',           l: 'All' },
  { v: 'due_today',     l: 'Due Today' },
  { v: 'overdue',       l: 'Overdue' },
  { v: 'scheduled',     l: 'Scheduled' },
  { v: 'awaiting_reply',l: 'Awaiting Reply' },
  { v: 'interested',    l: 'Interested' },
  { v: 'maybe_later',   l: 'Maybe Later' },
  { v: 'not_interested',l: 'Not Interested' },
  { v: 'do_not_contact',l: 'Do Not Contact' },
] as const;

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmt(d: string | null): string {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function fmtFull(d: string | null): string {
  if (!d) return '—';
  const dt = new Date(d);
  const now = new Date();
  const diff = Math.round((dt.getTime() - now.getTime()) / 86400000);
  const label = diff < 0 ? `${Math.abs(diff)}d ago` : diff === 0 ? 'today' : `in ${diff}d`;
  return `${dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} (${label})`;
}

function isOverdue(d: string | null): boolean {
  if (!d) return false;
  return new Date(d) < new Date();
}

// ── Reply Modal ────────────────────────────────────────────────────────────────

function ReplyModal({
  lead,
  onClose,
  onSaved,
}: {
  lead: LeadInfo;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [replyType, setReplyType] = useState('interested');
  const [replyText, setReplyText] = useState('');
  const [notes, setNotes] = useState('');
  const [source, setSource] = useState('manual');
  const [loading, setLoading] = useState(false);

  async function submit(stopFollowUps: boolean) {
    setLoading(true);
    try {
      const res = await fetch('/api/outreach/replies/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId: lead.id, replyType, replyText: replyText || undefined, notes: notes || undefined, source }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to record reply');
      } else {
        toast.success(data.message || 'Reply recorded');
        onSaved();
        onClose();
      }
    } catch {
      toast.error('Failed to record reply');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold text-gray-900 dark:text-white">Record Reply — {lead.businessName}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl font-bold px-1">×</button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Reply Type</label>
            <select
              value={replyType}
              onChange={e => setReplyType(e.target.value)}
              className="w-full text-sm border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200"
            >
              <option value="interested">Interested ✓</option>
              <option value="maybe_later">Maybe Later</option>
              <option value="not_interested">Not Interested</option>
              <option value="question">Asked a Question</option>
              <option value="invalid">Invalid / Spam</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Reply Text (optional)</label>
            <textarea
              rows={3}
              value={replyText}
              onChange={e => setReplyText(e.target.value)}
              placeholder="Paste or type the reply message..."
              className="w-full text-sm border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200 resize-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Notes (optional)</label>
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Internal notes..."
              className="w-full text-sm border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Source</label>
            <select
              value={source}
              onChange={e => setSource(e.target.value)}
              className="w-full text-sm border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200"
            >
              <option value="manual">Manual entry</option>
              <option value="email">Email</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="linkedin">LinkedIn</option>
            </select>
          </div>

          {replyType === 'not_interested' && (
            <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-3 text-xs text-red-600 dark:text-red-400">
              This will set Do Not Contact and cancel all pending follow-ups.
            </div>
          )}
          {replyType === 'maybe_later' && (
            <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-3 text-xs text-purple-600 dark:text-purple-400">
              A new follow-up will be scheduled in 30 days.
            </div>
          )}
        </div>
        <div className="px-5 py-4 border-t border-gray-200 dark:border-gray-700 flex gap-2">
          <button
            onClick={() => submit(false)}
            disabled={loading}
            className="flex-1 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition disabled:opacity-60"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin mx-auto" /> : 'Save Reply'}
          </button>
          <button
            onClick={() => submit(true)}
            disabled={loading}
            className="flex-1 py-2 text-sm bg-gray-600 hover:bg-gray-700 text-white rounded-lg font-medium transition disabled:opacity-60"
          >
            Save & Stop Follow-up
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Generate-Due Results Modal ─────────────────────────────────────────────────

function GenDueModal({
  result,
  onClose,
}: {
  result: { generated: number; skipped: number; failed: number; total: number; message: string; results: Array<{ businessName: string; status: string; reason?: string; sequenceNumber?: number; isFinal?: boolean }> };
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold text-gray-900 dark:text-white">Generate Due — Results</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl font-bold px-1">×</button>
        </div>
        <div className="px-5 py-4">
          <div className="grid grid-cols-3 gap-3 mb-3">
            <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-3 text-center">
              <div className="text-xl font-bold text-green-600">{result.generated}</div>
              <div className="text-xs text-gray-500">Generated</div>
            </div>
            <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-xl p-3 text-center">
              <div className="text-xl font-bold text-yellow-600">{result.skipped}</div>
              <div className="text-xs text-gray-500">Skipped</div>
            </div>
            <div className="bg-red-50 dark:bg-red-900/20 rounded-xl p-3 text-center">
              <div className="text-xl font-bold text-red-600">{result.failed}</div>
              <div className="text-xs text-gray-500">Failed</div>
            </div>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400">{result.message}</p>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-3 space-y-1">
          {result.results.map((r, i) => (
            <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-gray-100 dark:border-gray-700">
              <span className="font-medium text-gray-700 dark:text-gray-300 truncate max-w-[180px]">{r.businessName}</span>
              <span className={r.status === 'generated' ? 'text-green-600' : r.status === 'failed' ? 'text-red-500' : 'text-gray-400'}>
                {r.status === 'generated'
                  ? `✓ seq ${r.sequenceNumber}${r.isFinal ? ' (final)' : ''}`
                  : r.status === 'failed' ? '✗ failed' : `→ ${r.reason ?? 'skipped'}`}
              </span>
            </div>
          ))}
        </div>
        <div className="px-5 py-4 border-t border-gray-200 dark:border-gray-700">
          <button onClick={onClose} className="w-full py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium">Done</button>
        </div>
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

function FollowUpsPageInner() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [rows, setRows] = useState<ContactStateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);

  // Sort
  const [sortKey, setSortKey] = useState<'nextFollowUpAt' | 'lastContactedAt' | 'businessName' | 'followUpCount'>('nextFollowUpAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Modals
  const [replyTarget, setReplyTarget] = useState<LeadInfo | null>(null);
  const [genResult, setGenResult] = useState<Parameters<typeof GenDueModal>[0]['result'] | null>(null);

  // Per-row loading
  const [rowLoading, setRowLoading] = useState<string | null>(null);
  const [genDueLoading, setGenDueLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/outreach/follow-ups?filter=${filter}&limit=100`);
      const data = await res.json();
      setStats(data.stats);
      setRows(data.rows || []);
    } catch {
      toast.error('Failed to load follow-ups');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Sort rows
  const sorted = [...rows].sort((a, b) => {
    let av: string | number = 0, bv: string | number = 0;
    if (sortKey === 'nextFollowUpAt') { av = a.nextFollowUpAt ?? '9999'; bv = b.nextFollowUpAt ?? '9999'; }
    if (sortKey === 'lastContactedAt') { av = a.lastContactedAt ?? ''; bv = b.lastContactedAt ?? ''; }
    if (sortKey === 'businessName') { av = a.lead.businessName.toLowerCase(); bv = b.lead.businessName.toLowerCase(); }
    if (sortKey === 'followUpCount') { av = a.followUpCount; bv = b.followUpCount; }
    if (av < bv) return sortDir === 'asc' ? -1 : 1;
    if (av > bv) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  function toggleSort(k: typeof sortKey) {
    if (sortKey === k) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(k); setSortDir('asc'); }
  }

  function SortIcon({ k }: { k: typeof sortKey }) {
    if (sortKey !== k) return <ChevronDown className="w-3 h-3 opacity-30" />;
    return sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />;
  }

  // Generate due follow-ups
  async function handleGenerateDue() {
    if (!window.confirm('Generate follow-up drafts for all due leads? Only leads where the scheduled date has passed will be processed.')) return;
    setGenDueLoading(true);
    try {
      const res = await fetch('/api/outreach/follow-ups/generate-due', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      setGenResult(data);
      fetchData();
    } catch {
      toast.error('Failed to generate follow-ups');
    } finally {
      setGenDueLoading(false);
    }
  }

  // Approve a follow-up
  async function handleApprove(row: ContactStateRow, fuId: string) {
    setRowLoading(`${row.leadId}_approve`);
    try {
      const res = await fetch(`/api/outreach/follow-ups/${fuId}/approve`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) toast.error(data.error || 'Approval failed');
      else { toast.success('Follow-up approved'); fetchData(); }
    } catch { toast.error('Approval failed'); }
    finally { setRowLoading(null); }
  }

  // Mark sent
  async function handleMarkSent(row: ContactStateRow, fuId: string) {
    if (!window.confirm(`Mark follow-up for ${row.lead.businessName} as manually sent?`)) return;
    setRowLoading(`${row.leadId}_sent`);
    try {
      const res = await fetch(`/api/outreach/follow-ups/${fuId}/mark-sent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sentVia: 'manual' }),
      });
      const data = await res.json();
      if (!res.ok) toast.error(data.error || 'Mark sent failed');
      else {
        toast.success(data.isFinal ? 'Final follow-up marked sent — sequence complete' : `Marked sent. Next follow-up in ${data.nextFollowUpScheduledDays}d`);
        fetchData();
      }
    } catch { toast.error('Mark sent failed'); }
    finally { setRowLoading(null); }
  }

  // Mark DNC
  async function handleMarkDNC(row: ContactStateRow) {
    if (!window.confirm(`Mark "${row.lead.businessName}" as Do Not Contact? All pending follow-ups will be cancelled.`)) return;
    setRowLoading(`${row.leadId}_dnc`);
    try {
      const res = await fetch(`/api/outreach/leads/${row.leadId}/do-not-contact`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) toast.error(data.error || 'Failed');
      else { toast.success(data.message); fetchData(); }
    } catch { toast.error('Failed to mark DNC'); }
    finally { setRowLoading(null); }
  }

  // Copy last follow-up body
  async function handleCopy(row: ContactStateRow) {
    try {
      const res = await fetch(`/api/outreach/follow-ups?filter=all&limit=1`, {});
      // Quick toast — for full copy, user opens preview
      toast('Use the Preview button to copy the draft message', { icon: '📋' });
    } catch { toast.error('Copy failed'); }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Follow-up Tracker</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Sequence: Day 0 → Day 3 → Day 7 → Day 14 (final) · Manual approval required
          </p>
        </div>
        <button
          onClick={handleGenerateDue}
          disabled={genDueLoading}
          className="flex items-center gap-2 px-4 py-2.5 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition disabled:opacity-60"
        >
          {genDueLoading
            ? <><RefreshCw className="w-4 h-4 animate-spin" /> Generating…</>
            : <><Zap className="w-4 h-4" /> Generate Due Follow-ups</>
          }
        </button>
      </div>

      {/* Stat cards */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
          {STAT_CARDS.map(({ key, icon: Icon, label, color, bg }) => (
            <button
              key={key}
              onClick={() => setFilter(filter === key ? 'all' : key)}
              className={`${bg} rounded-xl p-3 text-left transition hover:opacity-90 ${filter === key ? 'ring-2 ring-blue-400' : ''}`}
            >
              <Icon className={`w-4 h-4 ${color} mb-1`} />
              <div className={`text-xl font-bold ${color}`}>{stats[key as keyof Stats]}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400 leading-tight mt-0.5">{label}</div>
            </button>
          ))}
        </div>
      )}

      {/* Filter bar */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex gap-1 flex-wrap">
            {FILTERS.map(({ v, l }) => (
              <button
                key={v}
                onClick={() => setFilter(v)}
                className={`px-2.5 py-1 text-xs rounded-full font-medium transition ${
                  filter === v
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <button onClick={() => setShowFilters(v => !v)} className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 transition">
            <Filter className="w-3 h-3" /> {showFilters ? 'Less' : 'More'} {showFilters ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-center py-12 text-gray-400"><RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" />Loading…</div>
      ) : sorted.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
          <div className="text-4xl mb-2">📭</div>
          <div className="text-gray-500 font-medium">No leads match this filter</div>
          <p className="text-sm text-gray-400 mt-1">
            Make sure you have sent initial outreach from the{' '}
            <Link href="/outreach/drafts" className="text-blue-500 hover:underline">Drafts page</Link>.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/60 border-b border-gray-200 dark:border-gray-700 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  <th className="text-left px-4 py-3">
                    <button onClick={() => toggleSort('businessName')} className="flex items-center gap-1 hover:text-gray-700">
                      Business <SortIcon k="businessName" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3">Category</th>
                  <th className="text-left px-4 py-3">Country</th>
                  <th className="text-left px-4 py-3">
                    <button onClick={() => toggleSort('lastContactedAt')} className="flex items-center gap-1 hover:text-gray-700">
                      Last Contact <SortIcon k="lastContactedAt" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3">
                    <button onClick={() => toggleSort('nextFollowUpAt')} className="flex items-center gap-1 hover:text-gray-700">
                      Next Follow-up <SortIcon k="nextFollowUpAt" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3">
                    <button onClick={() => toggleSort('followUpCount')} className="flex items-center gap-1 hover:text-gray-700">
                      Count <SortIcon k="followUpCount" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {sorted.map(row => {
                  const statusInfo = CONTACT_STATUS_LABELS[row.currentStatus] ?? CONTACT_STATUS_LABELS.new;
                  const overdue = isOverdue(row.nextFollowUpAt);
                  const isLoading = (k: string) => rowLoading === `${row.leadId}_${k}`;

                  return (
                    <tr key={row.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition">
                      <td className="px-4 py-3">
                        <Link href={`/leads/${row.lead.id}`} className="font-medium text-gray-900 dark:text-white hover:text-blue-600 transition truncate max-w-[160px] block">
                          {row.lead.businessName}
                        </Link>
                        {row.lead.email && <div className="text-xs text-gray-400 truncate max-w-[160px]">{row.lead.email}</div>}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">{row.lead.category}</td>
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">{row.lead.country}</td>
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">{fmt(row.lastContactedAt)}</td>
                      <td className="px-4 py-3 text-xs">
                        {row.nextFollowUpAt ? (
                          <span className={overdue ? 'text-red-500 font-medium' : 'text-gray-600 dark:text-gray-400'}>
                            {overdue && '⚠ '}
                            {fmtFull(row.nextFollowUpAt)}
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                          {row.followUpCount}/{row.maxFollowUps}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusInfo.color}`}>
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {/* View lead */}
                          <Link href={`/leads/${row.lead.id}`} title="View lead" className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition">
                            <Eye className="w-3.5 h-3.5" />
                          </Link>

                          {/* Record reply */}
                          {!row.doNotContact && !['replied_interested', 'not_interested', 'do_not_contact', 'closed'].includes(row.currentStatus) && (
                            <button
                              onClick={() => setReplyTarget(row.lead)}
                              title="Record reply"
                              className="p-1.5 rounded-lg text-gray-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Mark DNC */}
                          {!row.doNotContact && row.currentStatus !== 'do_not_contact' && (
                            <button
                              onClick={() => handleMarkDNC(row)}
                              disabled={isLoading('dnc')}
                              title="Mark Do Not Contact"
                              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition disabled:opacity-40"
                            >
                              {isLoading('dnc') ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Ban className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-700 text-xs text-gray-400">
            {sorted.length} lead{sorted.length !== 1 ? 's' : ''} · filter: {filter}
          </div>
        </div>
      )}

      {/* Safety notice */}
      <div className="text-xs text-gray-400 bg-gray-50 dark:bg-gray-800/50 rounded-lg px-4 py-3 flex gap-2">
        <ShieldCheck className="w-4 h-4 flex-shrink-0 mt-0.5 text-gray-400" />
        <span>
          No emails are sent automatically. Follow-up drafts require manual approval and manual mark-as-sent.
          Sequence: Day 0 (initial) → Day 3 → Day 7 → Day 14 (final) then stops.
          Replies of &quot;not interested&quot; stop all future contact immediately.
        </span>
      </div>

      {/* Modals */}
      {replyTarget && (
        <ReplyModal lead={replyTarget} onClose={() => setReplyTarget(null)} onSaved={fetchData} />
      )}
      {genResult && (
        <GenDueModal result={genResult} onClose={() => setGenResult(null)} />
      )}
    </div>
  );
}

export default function FollowUpsPage() {
  return (
    <Suspense fallback={<div className="text-center py-12 text-gray-400">Loading follow-ups…</div>}>
      <FollowUpsPageInner />
    </Suspense>
  );
}
