'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2, XCircle, Copy, Send, Eye, RefreshCw,
  ShieldCheck, ShieldAlert, ChevronDown, ChevronUp,
  Zap, Users, FileText, ThumbsUp, Mail, MessageSquare,
  AlertOctagon, SkipForward, Filter,
} from 'lucide-react';
import toast from 'react-hot-toast';

// ─── Types ────────────────────────────────────────────────────────────────────

interface LatestDraft {
  id: string;
  subject: string;
  body: string;
  bodyText?: string;
  approvalStatus: string;
  sequence: number;
  createdAt: string;
  sentAt?: string;
  qualityScore: number;
  isDemoLead: boolean;
  channel: string;
  version: number;
  allChecksPass: boolean;
  checkHasEmail: boolean;
  checkPersonalized: boolean;
  checkNotDuplicate: boolean;
  checkDailyLimit: boolean;
  checkLeadQuality: boolean;
  skippedReason?: string;
}

interface LeadRow {
  id: string;
  businessName: string;
  contactPerson?: string;
  category: string;
  country: string;
  city?: string;
  email?: string;
  leadScore: number;
  leadClassification?: string;
  estimatedBudgetMin?: number;
  estimatedBudgetMax?: number;
  doNotContact: boolean;
  source?: string;
  emailStatus?: string;
  latestDraft: LatestDraft | null;
  draftStatus: string;
}

interface Stats {
  totalLeads: number;
  hotLeads: number;
  drafted: number;
  approved: number;
  sent: number;
  replied: number;
  notInterested: number;
  skipped: number;
}

interface GenerateAllResult {
  drafted: number;
  skipped: number;
  failed: number;
  total: number;
  message: string;
  results: Array<{
    leadId: string;
    businessName: string;
    status: 'drafted' | 'skipped' | 'failed';
    reason?: string;
    qualityScore?: number;
    isDemoLead?: boolean;
  }>;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DRAFT_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  no_draft:       { label: 'No Draft',       color: 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400' },
  pending:        { label: 'Pending',         color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300' },
  approved:       { label: 'Approved',        color: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' },
  sent:           { label: 'Sent',            color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' },
  replied:        { label: 'Replied',         color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300' },
  not_interested: { label: 'Not Interested',  color: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300' },
  skipped:        { label: 'Skipped',         color: 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400' },
  failed:         { label: 'Failed',          color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
};

const STAT_CARDS = [
  { key: 'totalLeads',    icon: Users,          label: 'Total Leads',     color: 'text-gray-600 dark:text-gray-300',   bg: 'bg-gray-100 dark:bg-gray-700' },
  { key: 'hotLeads',      icon: Zap,            label: 'Hot / Good',      color: 'text-orange-600 dark:text-orange-300', bg: 'bg-orange-100 dark:bg-orange-900/30' },
  { key: 'drafted',       icon: FileText,       label: 'Drafted',         color: 'text-yellow-600 dark:text-yellow-300', bg: 'bg-yellow-100 dark:bg-yellow-900/30' },
  { key: 'approved',      icon: ThumbsUp,       label: 'Approved',        color: 'text-green-600 dark:text-green-300',  bg: 'bg-green-100 dark:bg-green-900/30' },
  { key: 'sent',          icon: Mail,           label: 'Sent',            color: 'text-blue-600 dark:text-blue-300',    bg: 'bg-blue-100 dark:bg-blue-900/30' },
  { key: 'replied',       icon: MessageSquare,  label: 'Replied',         color: 'text-purple-600 dark:text-purple-300', bg: 'bg-purple-100 dark:bg-purple-900/30' },
  { key: 'notInterested', icon: AlertOctagon,   label: 'Not Interested',  color: 'text-red-600 dark:text-red-300',      bg: 'bg-red-100 dark:bg-red-900/30' },
  { key: 'skipped',       icon: SkipForward,    label: 'Skipped',         color: 'text-gray-500 dark:text-gray-400',    bg: 'bg-gray-100 dark:bg-gray-700' },
] as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatBudget(min?: number, max?: number) {
  if (!min && !max) return '—';
  if (min && max) return `$${min}–$${max}`;
  return `$${min ?? max}`;
}

function scoreColor(score: number) {
  if (score >= 80) return 'text-green-600 dark:text-green-400';
  if (score >= 60) return 'text-yellow-600 dark:text-yellow-400';
  return 'text-red-500 dark:text-red-400';
}

// ─── Draft Preview Modal ───────────────────────────────────────────────────────

function DraftPreviewModal({
  lead,
  draft,
  onClose,
  onApprove,
  onMarkSent,
  onRegenerate,
}: {
  lead: LeadRow;
  draft: LatestDraft;
  onClose: () => void;
  onApprove: () => Promise<void>;
  onMarkSent: () => Promise<void>;
  onRegenerate: () => Promise<void>;
}) {
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  async function run(key: string, fn: () => Promise<void>) {
    setActionLoading(key);
    try { await fn(); } finally { setActionLoading(null); }
  }

  function copyToClipboard() {
    const text = draft.bodyText || draft.body.replace(/<[^>]+>/g, '');
    navigator.clipboard.writeText(text).then(
      () => toast.success('Copied to clipboard!'),
      () => toast.error('Copy failed — select text manually'),
    );
  }

  const statusInfo = DRAFT_STATUS_LABELS[draft.approvalStatus] ?? DRAFT_STATUS_LABELS.pending;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 px-4 py-6"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-gray-800 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-gray-900 dark:text-white text-lg">
                {lead.businessName}
              </h3>
              {draft.isDemoLead && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300 font-medium">
                  DEMO
                </span>
              )}
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusInfo.color}`}>
                {statusInfo.label}
              </span>
            </div>
            <div className="text-sm text-gray-500 mt-0.5">
              To: {lead.email || '(no email)'} · {lead.category} · {lead.country}
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xl font-bold leading-none px-1"
          >
            ×
          </button>
        </div>

        {/* Quality bar */}
        <div className="px-5 py-3 bg-gray-50 dark:bg-gray-700/40 border-b border-gray-200 dark:border-gray-700 flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            {draft.allChecksPass
              ? <ShieldCheck className="w-4 h-4 text-green-500" />
              : <ShieldAlert className="w-4 h-4 text-red-500" />
            }
            <span className={`text-sm font-semibold ${draft.allChecksPass ? 'text-green-600 dark:text-green-400' : 'text-red-500'}`}>
              {draft.allChecksPass ? 'All checks passed' : 'Some checks failed'}
            </span>
          </div>
          <div className="text-sm text-gray-500">
            Quality: <span className={`font-semibold ${scoreColor(draft.qualityScore)}`}>{draft.qualityScore}/100</span>
          </div>
          <div className="text-sm text-gray-500">v{draft.version}</div>
          <div className="text-sm text-gray-500 capitalize">{draft.channel}</div>
          <div className="ml-auto flex items-center gap-3 text-xs text-gray-400">
            {[
              ['Email', draft.checkHasEmail],
              ['Personalised', draft.checkPersonalized],
              ['No Dupe', draft.checkNotDuplicate],
              ['Limit OK', draft.checkDailyLimit],
              ['Quality', draft.checkLeadQuality],
            ].map(([lbl, pass]) => (
              <span key={lbl as string} className="flex items-center gap-0.5">
                {pass
                  ? <CheckCircle2 className="w-3 h-3 text-green-500" />
                  : <XCircle className="w-3 h-3 text-red-400" />
                }
                {lbl as string}
              </span>
            ))}
          </div>
        </div>

        {/* Draft body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          <div>
            <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">Subject</div>
            <div className="text-sm font-medium text-gray-800 dark:text-gray-200 bg-gray-50 dark:bg-gray-700/50 px-3 py-2 rounded-lg">
              {draft.subject}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">Message</div>
            <div className="text-sm text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 whitespace-pre-wrap leading-relaxed font-mono text-xs">
              {draft.bodyText || draft.body.replace(/<[^>]+>/g, '')}
            </div>
          </div>
        </div>

        {/* Action bar */}
        <div className="px-5 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center gap-2 flex-wrap">
          {/* Copy */}
          <button
            onClick={copyToClipboard}
            className="flex items-center gap-1.5 px-4 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition"
          >
            <Copy className="w-4 h-4" /> Copy Message
          </button>

          {/* Regenerate */}
          <button
            onClick={() => run('regen', onRegenerate)}
            disabled={actionLoading === 'regen'}
            className="flex items-center gap-1.5 px-4 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition"
          >
            {actionLoading === 'regen'
              ? <RefreshCw className="w-4 h-4 animate-spin" />
              : <RefreshCw className="w-4 h-4" />
            }
            Regenerate
          </button>

          <div className="ml-auto flex gap-2">
            {draft.approvalStatus === 'pending' && (
              <button
                onClick={() => run('approve', onApprove)}
                disabled={actionLoading === 'approve'}
                className="flex items-center gap-1.5 px-4 py-2 text-sm bg-green-600 hover:bg-green-700 text-white rounded-lg transition font-medium"
              >
                <CheckCircle2 className="w-4 h-4" />
                {actionLoading === 'approve' ? 'Approving…' : 'Approve'}
              </button>
            )}
            {draft.approvalStatus === 'approved' && (
              <button
                onClick={() => {
                  if (!window.confirm(`Mark as manually sent to ${lead.businessName}?`)) return;
                  run('sent', onMarkSent);
                }}
                disabled={actionLoading === 'sent'}
                className="flex items-center gap-1.5 px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition font-medium"
              >
                <Send className="w-4 h-4" />
                {actionLoading === 'sent' ? 'Marking…' : 'Mark as Sent'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Generate-All Result Modal ─────────────────────────────────────────────────

function GenerateAllModal({ result, onClose }: { result: GenerateAllResult; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden max-h-[80vh] flex flex-col">
        <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
          <h3 className="font-semibold text-gray-900 dark:text-white">Generate All — Results</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl font-bold px-1">×</button>
        </div>
        <div className="px-5 py-4">
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-green-600 dark:text-green-400">{result.drafted}</div>
              <div className="text-xs text-gray-500 mt-0.5">Drafted</div>
            </div>
            <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">{result.skipped}</div>
              <div className="text-xs text-gray-500 mt-0.5">Skipped</div>
            </div>
            <div className="bg-red-50 dark:bg-red-900/20 rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-red-600 dark:text-red-400">{result.failed}</div>
              <div className="text-xs text-gray-500 mt-0.5">Failed</div>
            </div>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">{result.message}</p>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-4 space-y-1">
          {result.results.map((r, i) => (
            <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-gray-100 dark:border-gray-700">
              <span className="font-medium text-gray-700 dark:text-gray-300 truncate max-w-[200px]">{r.businessName}</span>
              <div className="flex items-center gap-2">
                {r.isDemoLead && <span className="text-orange-500 font-medium">DEMO</span>}
                {r.qualityScore !== undefined && <span className={scoreColor(r.qualityScore)}>{r.qualityScore}pts</span>}
                <span className={
                  r.status === 'drafted' ? 'text-green-600' :
                  r.status === 'failed'  ? 'text-red-500' :
                  'text-gray-400'
                }>
                  {r.status === 'drafted' ? '✓ drafted' : r.status === 'failed' ? '✗ failed' : `→ ${r.reason ?? 'skipped'}`}
                </span>
              </div>
            </div>
          ))}
        </div>
        <div className="px-5 py-4 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={onClose}
            className="w-full py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main inner page ──────────────────────────────────────────────────────────

function DraftsPageInner() {
  const searchParams = useSearchParams();
  const initStatus = searchParams.get('status') || '';

  // Data
  const [stats, setStats] = useState<Stats | null>(null);
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterCategory, setFilterCategory] = useState('');
  const [filterCountry, setFilterCountry] = useState('');
  const [filterStatus, setFilterStatus] = useState(initStatus);
  const [filterMinScore, setFilterMinScore] = useState(0);
  const [showFilters, setShowFilters] = useState(false);

  // Sort
  const [sortKey, setSortKey] = useState<'leadScore' | 'businessName' | 'draftStatus'>('leadScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Modal
  const [previewLead, setPreviewLead] = useState<LeadRow | null>(null);

  // Generate all
  const [genLoading, setGenLoading] = useState(false);
  const [genResult, setGenResult] = useState<GenerateAllResult | null>(null);

  // Per-lead generate loading
  const [genLeadLoading, setGenLeadLoading] = useState<string | null>(null);

  // Fetch overview
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterCategory) params.set('category', filterCategory);
      if (filterCountry) params.set('country', filterCountry);
      if (filterStatus) params.set('draftStatus', filterStatus);
      if (filterMinScore > 0) params.set('minScore', String(filterMinScore));

      const res = await fetch(`/api/outreach/drafts/overview?${params}`);
      const data = await res.json();
      setStats(data.stats);
      setLeads(data.leads || []);
    } catch {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [filterCategory, filterCountry, filterStatus, filterMinScore]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Derive unique filter options from loaded leads
  const categories = Array.from(new Set(leads.map(l => l.category))).sort();
  const countries = Array.from(new Set(leads.map(l => l.country))).sort();

  // Sort leads
  const sortedLeads = [...leads].sort((a, b) => {
    let av: string | number = 0, bv: string | number = 0;
    if (sortKey === 'leadScore') { av = a.leadScore; bv = b.leadScore; }
    if (sortKey === 'businessName') { av = a.businessName.toLowerCase(); bv = b.businessName.toLowerCase(); }
    if (sortKey === 'draftStatus') { av = a.draftStatus; bv = b.draftStatus; }
    if (av < bv) return sortDir === 'asc' ? -1 : 1;
    if (av > bv) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  function toggleSort(key: typeof sortKey) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  }

  function SortIcon({ k }: { k: typeof sortKey }) {
    if (sortKey !== k) return <ChevronDown className="w-3 h-3 opacity-30" />;
    return sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />;
  }

  // Generate all drafts
  async function handleGenerateAll() {
    if (!window.confirm('Generate drafts for all eligible leads? Existing active drafts will be skipped.')) return;
    setGenLoading(true);
    try {
      const res = await fetch('/api/outreach/drafts/generate-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skipExisting: true, includeAll: true }),
      });
      const data: GenerateAllResult = await res.json();
      setGenResult(data);
      fetchData();
    } catch {
      toast.error('Generate all failed');
    } finally {
      setGenLoading(false);
    }
  }

  // Generate single lead draft
  async function handleGenerate(lead: LeadRow) {
    setGenLeadLoading(lead.id);
    try {
      const hasDraft = lead.latestDraft && !['skipped', 'failed'].includes(lead.latestDraft.approvalStatus);
      const res = await fetch('/api/outreach/drafts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId: lead.id, forceRegenerate: hasDraft }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Generation failed');
      } else {
        toast.success(`Draft generated (score ${data.qualityScore}/100)`);
        fetchData();
      }
    } catch {
      toast.error('Generation failed');
    } finally {
      setGenLeadLoading(null);
    }
  }

  // Approve draft
  async function handleApprove(lead: LeadRow) {
    if (!lead.latestDraft) return;
    const res = await fetch(`/api/outreach/drafts/${lead.latestDraft.id}/approve`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || 'Approval failed');
    } else {
      toast.success('Draft approved — copy the message and send manually');
      fetchData();
      // Update preview with refreshed lead
      setPreviewLead(prev => prev ? { ...prev, latestDraft: data.draft } : null);
    }
  }

  // Mark sent
  async function handleMarkSent(lead: LeadRow) {
    if (!lead.latestDraft) return;
    const res = await fetch(`/api/outreach/drafts/${lead.latestDraft.id}/mark-sent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sentVia: 'manual' }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || 'Mark sent failed');
    } else {
      toast.success('Marked as sent!');
      fetchData();
      setPreviewLead(null);
    }
  }

  // Regenerate (forceRegenerate)
  async function handleRegenerate(lead: LeadRow) {
    const res = await fetch('/api/outreach/drafts/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId: lead.id, forceRegenerate: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || 'Regeneration failed');
    } else {
      toast.success(`New draft v${data.version} generated (score ${data.qualityScore}/100)`);
      fetchData();
      setPreviewLead(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* ── Page header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Outreach Drafts</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Generate, review, copy, and track personalised outreach messages
          </p>
        </div>
        <button
          onClick={handleGenerateAll}
          disabled={genLoading}
          className="flex items-center gap-2 px-4 py-2.5 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition disabled:opacity-60"
        >
          {genLoading
            ? <><RefreshCw className="w-4 h-4 animate-spin" /> Generating…</>
            : <><Zap className="w-4 h-4" /> Generate All Drafts</>
          }
        </button>
      </div>

      {/* ── 8 Stat cards ── */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
          {STAT_CARDS.map(({ key, icon: Icon, label, color, bg }) => (
            <button
              key={key}
              onClick={() => setFilterStatus(filterStatus === key ? '' : key === 'totalLeads' || key === 'hotLeads' ? '' : key)}
              className={`${bg} rounded-xl p-3 text-left transition hover:opacity-90 ${filterStatus === key ? 'ring-2 ring-blue-400' : ''}`}
            >
              <Icon className={`w-4 h-4 ${color} mb-1`} />
              <div className={`text-xl font-bold ${color}`}>{stats[key as keyof Stats]}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400 leading-tight mt-0.5">{label}</div>
            </button>
          ))}
        </div>
      )}

      {/* ── Filters ── */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 flex-wrap">
            {/* Status pills */}
            <div className="flex gap-1 flex-wrap">
              {[
                { v: '',               l: 'All' },
                { v: 'no_draft',       l: 'No Draft' },
                { v: 'pending',        l: 'Pending' },
                { v: 'approved',       l: 'Approved' },
                { v: 'sent',           l: 'Sent' },
                { v: 'replied',        l: 'Replied' },
                { v: 'not_interested', l: 'Not Interested' },
                { v: 'skipped',        l: 'Skipped' },
              ].map(({ v, l }) => (
                <button
                  key={v}
                  onClick={() => setFilterStatus(v)}
                  className={`px-2.5 py-1 text-xs rounded-full font-medium transition ${
                    filterStatus === v
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={() => setShowFilters(v => !v)}
            className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition"
          >
            <Filter className="w-3 h-3" /> More filters {showFilters ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        {showFilters && (
          <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Category</label>
              <select
                value={filterCategory}
                onChange={e => setFilterCategory(e.target.value)}
                className="w-full text-sm border border-gray-200 dark:border-gray-600 rounded-lg px-2 py-1.5 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200"
              >
                <option value="">All categories</option>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Country</label>
              <select
                value={filterCountry}
                onChange={e => setFilterCountry(e.target.value)}
                className="w-full text-sm border border-gray-200 dark:border-gray-600 rounded-lg px-2 py-1.5 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200"
              >
                <option value="">All countries</option>
                {countries.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Min Lead Score</label>
              <input
                type="number"
                min={0}
                max={100}
                value={filterMinScore}
                onChange={e => setFilterMinScore(Number(e.target.value))}
                className="w-full text-sm border border-gray-200 dark:border-gray-600 rounded-lg px-2 py-1.5 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-200"
              />
            </div>
            <div className="flex items-end">
              <button
                onClick={() => { setFilterCategory(''); setFilterCountry(''); setFilterStatus(''); setFilterMinScore(0); }}
                className="w-full text-sm text-gray-500 border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                Clear All
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Lead table ── */}
      {loading ? (
        <div className="text-center py-12 text-gray-400">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" />
          Loading leads…
        </div>
      ) : sortedLeads.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
          <div className="text-4xl mb-3">🔍</div>
          <div className="text-gray-500 dark:text-gray-400 font-medium">No leads match your filters</div>
          <p className="text-sm text-gray-400 mt-1">Try adjusting the filters above</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/60 border-b border-gray-200 dark:border-gray-700">
                  <th className="text-left px-4 py-3 font-medium text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wide">
                    <button
                      onClick={() => toggleSort('businessName')}
                      className="flex items-center gap-1 hover:text-gray-700 dark:hover:text-gray-200"
                    >
                      Business <SortIcon k="businessName" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wide">Category</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wide">Country</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wide">
                    <button
                      onClick={() => toggleSort('leadScore')}
                      className="flex items-center gap-1 hover:text-gray-700 dark:hover:text-gray-200"
                    >
                      Score <SortIcon k="leadScore" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wide">Budget</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wide">
                    <button
                      onClick={() => toggleSort('draftStatus')}
                      className="flex items-center gap-1 hover:text-gray-700 dark:hover:text-gray-200"
                    >
                      Draft Status <SortIcon k="draftStatus" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {sortedLeads.map(lead => {
                  const statusInfo = DRAFT_STATUS_LABELS[lead.draftStatus] ?? DRAFT_STATUS_LABELS.no_draft;
                  const isGenLoading = genLeadLoading === lead.id;
                  const hasDraft = !!lead.latestDraft;
                  const canApprove = lead.latestDraft?.approvalStatus === 'pending';
                  const canMarkSent = lead.latestDraft?.approvalStatus === 'approved';
                  const qualityScore = lead.latestDraft?.qualityScore;
                  const isDemoLead = lead.latestDraft?.isDemoLead ?? false;

                  return (
                    <tr
                      key={lead.id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition"
                    >
                      {/* Business Name */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/leads/${lead.id}`}
                            className="font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition truncate max-w-[180px]"
                          >
                            {lead.businessName}
                          </Link>
                          {isDemoLead && (
                            <span className="flex-shrink-0 text-xs px-1.5 py-0.5 rounded bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-300 font-medium">
                              DEMO
                            </span>
                          )}
                          {lead.doNotContact && (
                            <span className="flex-shrink-0 text-xs px-1.5 py-0.5 rounded bg-red-100 text-red-600 font-medium">DNC</span>
                          )}
                        </div>
                        {lead.email && (
                          <div className="text-xs text-gray-400 truncate max-w-[180px] mt-0.5">{lead.email}</div>
                        )}
                      </td>

                      {/* Category */}
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400 whitespace-nowrap">
                        {lead.category}
                      </td>

                      {/* Country */}
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400 whitespace-nowrap">
                        {lead.country}
                        {lead.city && <span className="text-gray-400">, {lead.city}</span>}
                      </td>

                      {/* Score */}
                      <td className="px-4 py-3">
                        <div className={`text-sm font-semibold ${scoreColor(lead.leadScore)}`}>
                          {lead.leadScore}
                        </div>
                        {qualityScore !== undefined && (
                          <div className={`text-xs ${scoreColor(qualityScore)}`}>q:{qualityScore}</div>
                        )}
                      </td>

                      {/* Budget */}
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400 whitespace-nowrap">
                        {formatBudget(lead.estimatedBudgetMin ?? undefined, lead.estimatedBudgetMax ?? undefined)}
                      </td>

                      {/* Draft Status */}
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusInfo.color}`}>
                          {statusInfo.label}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {/* Preview */}
                          {hasDraft && (
                            <button
                              onClick={() => setPreviewLead(lead)}
                              title="Preview draft"
                              className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Generate / Regenerate */}
                          <button
                            onClick={() => handleGenerate(lead)}
                            disabled={isGenLoading || lead.doNotContact}
                            title={hasDraft ? 'Regenerate draft' : 'Generate draft'}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 transition disabled:opacity-40"
                          >
                            {isGenLoading
                              ? <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              : <RefreshCw className="w-3.5 h-3.5" />
                            }
                          </button>

                          {/* Approve */}
                          {canApprove && (
                            <button
                              onClick={() => handleApprove(lead)}
                              title="Approve draft"
                              className="p-1.5 rounded-lg text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 transition"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Mark Sent */}
                          {canMarkSent && (
                            <button
                              onClick={() => {
                                if (!window.confirm(`Mark as sent to ${lead.businessName}?`)) return;
                                handleMarkSent(lead);
                              }}
                              title="Mark as manually sent"
                              className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Copy */}
                          {hasDraft && lead.latestDraft && (
                            <button
                              onClick={() => {
                                const text = lead.latestDraft!.bodyText || lead.latestDraft!.body.replace(/<[^>]+>/g, '');
                                navigator.clipboard.writeText(text).then(
                                  () => toast.success('Copied!'),
                                  () => toast.error('Copy failed'),
                                );
                              }}
                              title="Copy message"
                              className="p-1.5 rounded-lg text-gray-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition"
                            >
                              <Copy className="w-3.5 h-3.5" />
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
            Showing {sortedLeads.length} lead{sortedLeads.length !== 1 ? 's' : ''}
            {filterStatus && ` · filtered by "${filterStatus}"`}
          </div>
        </div>
      )}

      {/* ── Safety notice ── */}
      <div className="text-xs text-gray-400 dark:text-gray-500 bg-gray-50 dark:bg-gray-800/50 rounded-lg px-4 py-3 flex gap-2">
        <ShieldCheck className="w-4 h-4 flex-shrink-0 mt-0.5 text-gray-400" />
        <span>
          All drafts require manual review and approval. No emails are sent automatically.
          Copy the message and send from your own email client or tool.
          Each message is personalised per lead. Reply tracking is handled via the{' '}
          <Link href="/outreach/replies" className="underline hover:text-gray-600">Replies</Link> tab.
        </span>
      </div>

      {/* ── Modals ── */}
      {previewLead && previewLead.latestDraft && (
        <DraftPreviewModal
          lead={previewLead}
          draft={previewLead.latestDraft}
          onClose={() => setPreviewLead(null)}
          onApprove={() => handleApprove(previewLead)}
          onMarkSent={() => handleMarkSent(previewLead)}
          onRegenerate={() => handleRegenerate(previewLead)}
        />
      )}

      {genResult && (
        <GenerateAllModal
          result={genResult}
          onClose={() => setGenResult(null)}
        />
      )}
    </div>
  );
}

// ─── Default export with Suspense boundary ────────────────────────────────────

export default function DraftsPage() {
  return (
    <Suspense fallback={<div className="text-center py-12 text-gray-400">Loading drafts…</div>}>
      <DraftsPageInner />
    </Suspense>
  );
}
