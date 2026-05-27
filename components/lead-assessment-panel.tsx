'use client';

/**
 * components/lead-assessment-panel.tsx  — Phase 6
 *
 * Smart Lead Assessment Panel with:
 *  - 8 summary tiles (Total, Need YES, Pay HIGH, Ready to Draft,
 *    Draft Ready, Approved, Sent, Interested replies)
 *  - Per-lead cards: NEED/PAY badges, budget range, block reason, draft status
 *  - "Generate All Drafts" button with safety confirmation
 *  - Result modal: drafted / skipped / failed counts + skipped reasons
 *
 * SAFETY ENFORCED (display only — enforcement is server-side):
 *  - Missing / invalid email → blocked badge shown
 *  - Do Not Contact → blocked badge shown
 *  - Existing draft → blocked badge shown
 *  - Contacted within 7 days → blocked badge shown
 */

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';

// ── Types ──────────────────────────────────────────────────────────────────────

interface AssessedLead {
  id: string;
  businessName: string;
  category: string;
  country: string;
  email: string | null;
  leadScore: number;
  leadClassification: string | null;
  needScore: 'YES' | 'MAYBE' | 'NO';
  needReason: string;
  payScore: 'HIGH' | 'MEDIUM' | 'LOW';
  payReason: string;
  budgetRange: string;
  estimatedBudgetMin: number | null;
  estimatedBudgetMax: number | null;
  recommendedService: string;
  hasDraft: boolean;
  draftStatus: string | null;
  shouldContact: boolean;
  hasEmail: boolean;
  blockReason: string | null;
}

interface Summary {
  total: number;
  needYes: number;
  needMaybe: number;
  needNo: number;
  payHigh: number;
  payMedium: number;
  payLow: number;
  shouldContact: number;
  hasDraft: number;
  needsDraft: number;
  noEmail: number;
  approvedDrafts: number;
  sentDrafts: number;
  replies: number;
  interestedReplies: number;
}

interface AutoDraftResult {
  drafted: number;
  skipped: number;
  failed: number;
  total: number;
  message: string;
  results: {
    businessName: string;
    needScore: string;
    payScore: string;
    budgetRange: string;
    drafted: boolean;
    skipped?: string;
    failed?: string;
  }[];
}

// ── Badge config ───────────────────────────────────────────────────────────────

const NEED_BADGE: Record<string, string> = {
  YES:   'bg-red-100 text-red-700 border-red-200',
  MAYBE: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  NO:    'bg-gray-100 text-gray-500 border-gray-200',
};
const NEED_LABEL: Record<string, string> = {
  YES: '✅ Needs It', MAYBE: '🤔 Maybe', NO: '❌ No Need',
};

const PAY_BADGE: Record<string, string> = {
  HIGH:   'bg-green-100 text-green-700 border-green-200',
  MEDIUM: 'bg-blue-100 text-blue-700 border-blue-200',
  LOW:    'bg-gray-100 text-gray-500 border-gray-200',
};
const PAY_LABEL: Record<string, string> = {
  HIGH: '💰 High Pay', MEDIUM: '💵 Mid Pay', LOW: '⚠️ Low',
};

// ── Summary tile component ─────────────────────────────────────────────────────

function SummaryTile({
  value, label, colorClass, href,
}: { value: number; label: string; colorClass: string; href?: string }) {
  const inner = (
    <div className={`rounded-xl border p-3 text-center ${colorClass}`}>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs mt-0.5 opacity-80 leading-tight">{label}</div>
    </div>
  );
  if (href) {
    return (
      <Link href={href} className="block hover:opacity-90 transition-opacity">
        {inner}
      </Link>
    );
  }
  return inner;
}

// ── Main Component ─────────────────────────────────────────────────────────────

export default function LeadAssessmentPanel() {
  const [leads, setLeads] = useState<AssessedLead[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<AutoDraftResult | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showSkipped, setShowSkipped] = useState(false);
  const [filter, setFilter] = useState<'ALL' | 'YES' | 'MAYBE'>('ALL');
  const [payFilter, setPayFilter] = useState<'ALL' | 'HIGH' | 'MEDIUM'>('ALL');
  const [showAll, setShowAll] = useState(false);

  const fetchAssessment = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/outreach/auto-draft');
      const data = await res.json();
      setLeads(data.leads ?? []);
      setSummary(data.summary ?? null);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAssessment(); }, [fetchAssessment]);

  const handleGenerateAll = async () => {
    const newCount = summary?.needsDraft ?? 0;
    if (newCount === 0) return;
    const ok = confirm(
      `Generate personalized draft emails?\n\n` +
      `• ${newCount} new leads will get a draft\n` +
      `• Safety gates applied: invalid email, Do Not Contact, duplicate drafts, recent contact\n` +
      `• All drafts go to /outreach/drafts as PENDING — nothing is sent automatically\n\n` +
      `Proceed?`
    );
    if (!ok) return;

    setGenerating(true);
    setResult(null);
    setShowSkipped(false);

    try {
      const res = await fetch('/api/outreach/auto-draft', { method: 'POST' });
      const data = await res.json();
      setResult(data);
      setShowModal(true);
      await fetchAssessment();
    } catch {
      // silent
    } finally {
      setGenerating(false);
    }
  };

  const filtered = leads.filter(l => {
    const needOk = filter === 'ALL' || l.needScore === filter;
    const payOk  = payFilter === 'ALL' || l.payScore === payFilter;
    return needOk && payOk;
  });

  const visible = showAll ? filtered : filtered.slice(0, 10);

  // ── Loading state ──────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="text-center py-10 text-gray-400 text-sm animate-pulse">
        Assessing leads…
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">

      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">🎯 Lead Assessment</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Need score · USD pay score · Auto-draft for all qualifying leads
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchAssessment}
            className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg text-gray-500 hover:bg-gray-50 transition"
          >
            ↻ Refresh
          </button>
          <button
            onClick={handleGenerateAll}
            disabled={generating || (summary?.needsDraft ?? 0) === 0}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {generating
              ? '⟳ Generating...'
              : `✉️ Generate Drafts for All (${summary?.needsDraft ?? 0} new)`
            }
          </button>
        </div>
      </div>

      {/* ── 8 Summary tiles (2 rows × 4) ── */}
      {summary && (
        <div className="space-y-2.5">
          {/* Row 1: Lead pipeline */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <SummaryTile value={summary.total}     label="📊 Total Leads"      colorClass="bg-gray-50 border-gray-200 text-gray-700" />
            <SummaryTile value={summary.needYes}   label="✅ Need It (YES)"     colorClass="bg-red-50 border-red-100 text-red-600" />
            <SummaryTile value={summary.payHigh}   label="💰 Can Pay (High)"    colorClass="bg-green-50 border-green-100 text-green-600" />
            <SummaryTile value={summary.needsDraft} label="📋 Ready to Draft"   colorClass="bg-orange-50 border-orange-100 text-orange-600" />
          </div>
          {/* Row 2: Outreach funnel */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <SummaryTile value={summary.hasDraft}        label="✉️ Draft Ready"     colorClass="bg-yellow-50 border-yellow-100 text-yellow-700" href="/outreach/drafts?status=pending" />
            <SummaryTile value={summary.approvedDrafts}  label="✓ Approved"         colorClass="bg-blue-50 border-blue-100 text-blue-600"   href="/outreach/drafts?status=approved" />
            <SummaryTile value={summary.sentDrafts}      label="📤 Sent"            colorClass="bg-indigo-50 border-indigo-100 text-indigo-600" href="/outreach/sent" />
            <SummaryTile value={summary.interestedReplies} label="🔥 Interested"    colorClass="bg-emerald-50 border-emerald-100 text-emerald-600" href="/outreach/replies" />
          </div>
        </div>
      )}

      {/* ── Safety note ── */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-xs text-amber-700 flex gap-2">
        <span>🔒</span>
        <span>
          <span className="font-semibold">Safe by design:</span> Safety gates skip leads with
          missing/invalid email, Do Not Contact flag, existing drafts, or recent contact within 7 days.
          All drafts are saved as PENDING — nothing is sent until you review and approve each one.
        </span>
      </div>

      {/* ── Filters ── */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs text-gray-500 font-medium">Need:</span>
        {(['ALL', 'YES', 'MAYBE'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-2.5 py-1 rounded-full text-xs border font-medium transition-all ${
              filter === f
                ? 'bg-gray-800 text-white border-gray-800'
                : 'bg-white text-gray-500 border-gray-200 hover:border-gray-400'
            }`}
          >
            {f === 'ALL' ? 'All' : f === 'YES' ? '✅ Need It' : '🤔 Maybe'}
          </button>
        ))}
        <span className="text-xs text-gray-300 mx-1">|</span>
        <span className="text-xs text-gray-500 font-medium">Pay:</span>
        {(['ALL', 'HIGH', 'MEDIUM'] as const).map(f => (
          <button
            key={f}
            onClick={() => setPayFilter(f)}
            className={`px-2.5 py-1 rounded-full text-xs border font-medium transition-all ${
              payFilter === f
                ? 'bg-gray-800 text-white border-gray-800'
                : 'bg-white text-gray-500 border-gray-200 hover:border-gray-400'
            }`}
          >
            {f === 'ALL' ? 'All' : f === 'HIGH' ? '💰 High' : '💵 Medium'}
          </button>
        ))}
        <span className="text-xs text-gray-400 ml-auto">{filtered.length} leads</span>
      </div>

      {/* ── Lead cards ── */}
      {filtered.length === 0 ? (
        <div className="text-center py-10 text-gray-400 text-sm">No leads match these filters.</div>
      ) : (
        <div className="space-y-2">
          {visible.map(lead => (
            <div
              key={lead.id}
              className={`flex items-start gap-3 p-3 rounded-xl border text-sm transition-all ${
                lead.shouldContact
                  ? 'bg-white border-gray-200'
                  : 'bg-gray-50 border-gray-100 opacity-60'
              }`}
            >
              {/* Left: name + meta */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-semibold text-gray-900 text-sm truncate max-w-[180px]">
                    {lead.businessName}
                  </span>

                  {!lead.hasEmail && (
                    <span className="px-1.5 py-0.5 bg-red-100 text-red-500 rounded text-xs font-medium">
                      no email
                    </span>
                  )}

                  {lead.blockReason && (
                    <span
                      title={lead.blockReason}
                      className="px-1.5 py-0.5 bg-gray-100 text-gray-400 rounded text-xs truncate max-w-[140px]"
                    >
                      🚫 {lead.blockReason}
                    </span>
                  )}

                  {lead.hasDraft && !lead.blockReason && (
                    <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                      lead.draftStatus === 'sent'     ? 'bg-indigo-100 text-indigo-600' :
                      lead.draftStatus === 'approved' ? 'bg-blue-100 text-blue-600' :
                                                        'bg-yellow-100 text-yellow-600'
                    }`}>
                      {lead.draftStatus === 'sent'     ? '📤 Sent' :
                       lead.draftStatus === 'approved' ? '✓ Approved' :
                                                         '📝 Draft Ready'}
                    </span>
                  )}
                </div>

                <div className="text-xs text-gray-400 mt-0.5 truncate">
                  {lead.category} · {lead.country}
                </div>
              </div>

              {/* Need badge */}
              <div className="shrink-0 text-center">
                <span className={`px-2 py-1 rounded-full text-xs font-semibold border ${NEED_BADGE[lead.needScore]}`}>
                  {NEED_LABEL[lead.needScore]}
                </span>
                <div
                  className="text-xs text-gray-400 mt-0.5 text-center max-w-[110px] truncate"
                  title={lead.needReason}
                >
                  {lead.needReason}
                </div>
              </div>

              {/* Pay badge */}
              <div className="shrink-0 text-right">
                <span className={`px-2 py-1 rounded-full text-xs font-semibold border ${PAY_BADGE[lead.payScore]}`}>
                  {PAY_LABEL[lead.payScore]}
                </span>
                <div className="text-xs text-gray-400 mt-0.5 font-mono">{lead.budgetRange}</div>
              </div>
            </div>
          ))}

          {filtered.length > 10 && (
            <button
              onClick={() => setShowAll(s => !s)}
              className="w-full py-2 text-xs text-blue-600 hover:text-blue-800 font-medium"
            >
              {showAll ? '▲ Show less' : `▼ Show all ${filtered.length} leads`}
            </button>
          )}
        </div>
      )}

      {/* ── Result Modal ── */}
      {showModal && result && (
        <div
          className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
          onClick={e => { if (e.target === e.currentTarget) setShowModal(false); }}
        >
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4">

            {/* Modal header */}
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                🎉 Draft Generation Complete
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-700 text-xl font-bold leading-none"
              >
                ×
              </button>
            </div>

            {/* Counts */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
                <div className="text-2xl font-bold text-green-600">{result.drafted}</div>
                <div className="text-xs text-green-500 mt-0.5">✅ Drafted</div>
              </div>
              <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3 text-center">
                <div className="text-2xl font-bold text-yellow-600">{result.skipped}</div>
                <div className="text-xs text-yellow-500 mt-0.5">⏭ Skipped</div>
              </div>
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-center">
                <div className="text-2xl font-bold text-red-600">{result.failed ?? 0}</div>
                <div className="text-xs text-red-500 mt-0.5">❌ Failed</div>
              </div>
            </div>

            {/* Drafted list (first 5) */}
            {result.drafted > 0 && (
              <div className="bg-green-50 border border-green-200 rounded-xl p-3 space-y-1">
                <div className="text-xs font-semibold text-green-800 uppercase tracking-wide">Drafts Created</div>
                {result.results.filter(r => r.drafted).slice(0, 5).map((r, i) => (
                  <div key={i} className="text-xs text-green-700">
                    ✅ <span className="font-medium">{r.businessName}</span>
                    {' '}— Need:{' '}
                    <span className={r.needScore === 'YES' ? 'text-red-600 font-semibold' : 'text-yellow-600'}>
                      {r.needScore}
                    </span>
                    {' '}· Pay:{' '}
                    <span className={r.payScore === 'HIGH' ? 'text-green-600 font-semibold' : 'text-blue-600'}>
                      {r.payScore}
                    </span>
                    {' '}· {r.budgetRange}
                  </div>
                ))}
                {result.drafted > 5 && (
                  <div className="text-xs text-green-600">…and {result.drafted - 5} more</div>
                )}
              </div>
            )}

            {/* Skipped / failed toggle */}
            {(result.skipped > 0 || (result.failed ?? 0) > 0) && (
              <div>
                <button
                  onClick={() => setShowSkipped(s => !s)}
                  className="text-xs text-gray-500 hover:text-gray-700 font-medium underline"
                >
                  {showSkipped ? '▲ Hide' : '▼ Show'} skipped &amp; failed
                  ({result.skipped + (result.failed ?? 0)} leads)
                </button>

                {showSkipped && (
                  <div className="mt-2 bg-gray-50 border border-gray-200 rounded-xl p-3 max-h-44 overflow-y-auto space-y-1">
                    {result.results
                      .filter(r => !r.drafted)
                      .slice(0, 40)
                      .map((r, i) => (
                        <div key={i} className="text-xs flex gap-1">
                          <span className={r.failed ? 'text-red-500 shrink-0' : 'text-yellow-500 shrink-0'}>
                            {r.failed ? '❌' : '⏭'}
                          </span>
                          <span className="font-medium text-gray-700 shrink-0">{r.businessName}</span>
                          <span className="text-gray-400 truncate">— {r.failed ?? r.skipped}</span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3 pt-1">
              <Link
                href="/outreach/drafts"
                onClick={() => setShowModal(false)}
                className="flex-1 text-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition"
              >
                → Review &amp; Approve Drafts
              </Link>
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-sm text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50"
              >
                Close
              </button>
            </div>

            <p className="text-xs text-gray-400 text-center">
              🔒 All {result.drafted} draft{result.drafted !== 1 ? 's' : ''} are PENDING —
              nothing is sent until you approve each one
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
