'use client';

/**
 * components/replies-workspace.tsx
 *
 * Phase 5 – Full Replies workspace component.
 *
 * Features:
 * - Poll replies button (manually triggered, never auto-runs)
 * - Reply cards with classification badges
 * - Classify / re-classify replies
 * - Mark DO NOT CONTACT
 * - Generate follow-up draft (never auto-sends)
 * - Filter by classification
 */

import { useState, useEffect, useCallback } from 'react';

// ── Types ──────────────────────────────────────────────────────────────────

type Classification =
  | 'INTERESTED'
  | 'ASKED_QUESTION'
  | 'NOT_INTERESTED'
  | 'DO_NOT_CONTACT'
  | 'AUTO_REPLY'
  | 'UNKNOWN'
  | 'ALL';

interface Lead {
  id: string;
  businessName: string;
  email: string | null;
  country: string;
  doNotContact: boolean;
}

interface OriginalDraft {
  id: string;
  subject: string;
  sentAt: string | null;
}

interface OutreachReply {
  id: string;
  leadId: string;
  lead: Lead;
  outreachDraft: OriginalDraft;
  gmailMessageId: string | null;
  gmailThreadId: string | null;
  fromEmail: string | null;
  fromName: string | null;
  subject: string | null;
  snippet: string | null;
  body: string | null;
  classification: Classification | null;
  classifiedAt: string | null;
  isProcessed: boolean;
  actionTaken: string | null;
  receivedAt: string;
}

interface PollResult {
  polled: number;
  newReplies: number;
  skipped: number;
  errors: string[];
  message: string;
}

// ── Constants ──────────────────────────────────────────────────────────────

const CLASSIFICATION_META: Record<string, { label: string; color: string; bg: string }> = {
  INTERESTED: { label: '✅ Interested', color: 'text-green-700', bg: 'bg-green-100 border-green-300' },
  ASKED_QUESTION: { label: '❓ Asked Question', color: 'text-blue-700', bg: 'bg-blue-100 border-blue-300' },
  NOT_INTERESTED: { label: '🚫 Not Interested', color: 'text-gray-600', bg: 'bg-gray-100 border-gray-300' },
  DO_NOT_CONTACT: { label: '⛔ Do Not Contact', color: 'text-red-700', bg: 'bg-red-100 border-red-300' },
  AUTO_REPLY: { label: '🤖 Auto Reply', color: 'text-yellow-700', bg: 'bg-yellow-100 border-yellow-300' },
  UNKNOWN: { label: '❓ Unknown', color: 'text-purple-700', bg: 'bg-purple-100 border-purple-300' },
};

// ── Main component ─────────────────────────────────────────────────────────

export default function RepliesWorkspace() {
  const [replies, setReplies] = useState<OutreachReply[]>([]);
  const [filter, setFilter] = useState<Classification>('ALL');
  const [loading, setLoading] = useState(false);
  const [polling, setPolling] = useState(false);
  const [pollResult, setPollResult] = useState<PollResult | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});
  const [toasts, setToasts] = useState<{ id: string; message: string; type: 'success' | 'error' | 'info' }[]>([]);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  };

  const fetchReplies = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/outreach/replies/poll');
      const data = await res.json();
      setReplies(data.replies ?? []);
    } catch {
      showToast('Failed to load replies', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReplies();
  }, [fetchReplies]);

  // ── Poll replies (manual only) ─────────────────────────────────────────

  const handlePollReplies = async () => {
    setPolling(true);
    setPollResult(null);
    try {
      const res = await fetch('/api/outreach/replies/poll', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? 'Poll failed', 'error');
        return;
      }
      setPollResult(data);
      showToast(data.message, data.newReplies > 0 ? 'success' : 'info');
      if (data.newReplies > 0) await fetchReplies();
    } catch {
      showToast('Failed to poll replies', 'error');
    } finally {
      setPolling(false);
    }
  };

  // ── Classify ───────────────────────────────────────────────────────────

  const handleClassify = async (replyId: string, classification?: string) => {
    setActionLoading((a) => ({ ...a, [`classify-${replyId}`]: true }));
    try {
      const res = await fetch(`/api/outreach/replies/${replyId}/classify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(classification ? { classification } : {}),
      });
      const data = await res.json();
      if (!res.ok) { showToast(data.error ?? 'Classification failed', 'error'); return; }
      showToast(`Classified as ${data.classification}`, 'success');
      await fetchReplies();
    } catch {
      showToast('Failed to classify', 'error');
    } finally {
      setActionLoading((a) => ({ ...a, [`classify-${replyId}`]: false }));
    }
  };

  // ── Do Not Contact ─────────────────────────────────────────────────────

  const handleDNC = async (leadId: string, businessName: string) => {
    if (!confirm(`Mark "${businessName}" as DO NOT CONTACT?\n\nThis will:\n• Cancel all pending drafts\n• Block all future outreach\n\nContinue?`)) return;
    setActionLoading((a) => ({ ...a, [`dnc-${leadId}`]: true }));
    try {
      const res = await fetch(`/api/outreach/leads/${leadId}/do-not-contact`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) { showToast(data.error ?? 'Failed', 'error'); return; }
      showToast(data.message, 'success');
      await fetchReplies();
    } catch {
      showToast('Failed to mark DNC', 'error');
    } finally {
      setActionLoading((a) => ({ ...a, [`dnc-${leadId}`]: false }));
    }
  };

  // ── Generate follow-up draft ───────────────────────────────────────────

  const handleFollowUpDraft = async (replyId: string) => {
    setActionLoading((a) => ({ ...a, [`followup-${replyId}`]: true }));
    try {
      const res = await fetch(`/api/outreach/replies/${replyId}/follow-up-draft`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.skippedReason ?? data.error ?? 'Failed', 'error');
        return;
      }
      showToast(`✅ Follow-up draft created! Go to Drafts tab to review → approve → send.`, 'success');
      await fetchReplies();
    } catch {
      showToast('Failed to generate follow-up draft', 'error');
    } finally {
      setActionLoading((a) => ({ ...a, [`followup-${replyId}`]: false }));
    }
  };

  // ── Filtered replies ───────────────────────────────────────────────────

  const filtered = filter === 'ALL'
    ? replies
    : replies.filter((r) => r.classification === filter);

  const counts = {
    ALL: replies.length,
    INTERESTED: replies.filter((r) => r.classification === 'INTERESTED').length,
    ASKED_QUESTION: replies.filter((r) => r.classification === 'ASKED_QUESTION').length,
    NOT_INTERESTED: replies.filter((r) => r.classification === 'NOT_INTERESTED').length,
    DO_NOT_CONTACT: replies.filter((r) => r.classification === 'DO_NOT_CONTACT').length,
    AUTO_REPLY: replies.filter((r) => r.classification === 'AUTO_REPLY').length,
    UNKNOWN: replies.filter((r) => r.classification === 'UNKNOWN').length,
  };

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Toast notifications */}
      <div className="fixed top-4 right-4 z-50 space-y-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-lg shadow-lg text-sm font-medium max-w-sm ${
              t.type === 'success' ? 'bg-green-600 text-white' :
              t.type === 'error' ? 'bg-red-600 text-white' :
              'bg-blue-600 text-white'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Reply Tracker</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Showing replies from known sent Gmail threads only. Never scans full inbox.
          </p>
        </div>
        <button
          onClick={handlePollReplies}
          disabled={polling}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm"
        >
          {polling ? (
            <>
              <span className="animate-spin">⟳</span> Checking threads...
            </>
          ) : (
            <>📥 Check for New Replies</>
          )}
        </button>
      </div>

      {/* Poll result banner */}
      {pollResult && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm">
          <div className="font-medium text-blue-800 mb-1">Poll Complete</div>
          <div className="text-blue-700 space-y-1">
            <div>Threads checked: {pollResult.polled}</div>
            <div>New replies found: <span className="font-semibold">{pollResult.newReplies}</span></div>
            <div>Already seen (skipped): {pollResult.skipped}</div>
            {pollResult.errors.length > 0 && (
              <div className="text-red-600 mt-2">
                Errors ({pollResult.errors.length}):{' '}
                {pollResult.errors.slice(0, 3).join(' | ')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Safety notice */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
        <span className="font-semibold">🔒 Safety rules active:</span> All follow-ups are created as drafts only — never auto-sent.
        DO NOT CONTACT leads are permanently blocked. Manual approval required before any email is sent.
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        {(['ALL', 'INTERESTED', 'ASKED_QUESTION', 'NOT_INTERESTED', 'DO_NOT_CONTACT', 'AUTO_REPLY', 'UNKNOWN'] as const).map((cls) => (
          <button
            key={cls}
            onClick={() => setFilter(cls)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
              filter === cls
                ? 'bg-gray-800 text-white border-gray-800'
                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
            }`}
          >
            {cls === 'ALL' ? 'All' : CLASSIFICATION_META[cls]?.label ?? cls}
            <span className="ml-1.5 bg-white/20 px-1.5 py-0.5 rounded-full text-xs">
              {counts[cls] ?? 0}
            </span>
          </button>
        ))}
      </div>

      {/* Reply list */}
      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading replies...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-gray-200 rounded-xl">
          <div className="text-4xl mb-3">📭</div>
          <div className="text-gray-500 font-medium">
            {replies.length === 0
              ? 'No replies yet. Click "Check for New Replies" to poll your Gmail threads.'
              : `No ${filter.toLowerCase().replace('_', ' ')} replies.`}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((reply) => {
            const meta = CLASSIFICATION_META[reply.classification ?? 'UNKNOWN'] ?? CLASSIFICATION_META.UNKNOWN;
            const isExpanded = expandedId === reply.id;
            const isDNC = reply.lead.doNotContact;

            return (
              <div
                key={reply.id}
                className={`border rounded-xl overflow-hidden transition-all ${
                  isDNC ? 'border-red-200 bg-red-50/30' : 'border-gray-200 bg-white'
                }`}
              >
                {/* Reply header */}
                <div
                  className="flex items-start gap-4 p-4 cursor-pointer hover:bg-gray-50 transition-colors"
                  onClick={() => setExpandedId(isExpanded ? null : reply.id)}
                >
                  {/* Classification badge */}
                  <div className={`shrink-0 px-2 py-1 rounded-full text-xs font-semibold border ${meta.bg} ${meta.color}`}>
                    {meta.label}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-gray-900 text-sm">{reply.lead.businessName}</span>
                      {isDNC && (
                        <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-medium">⛔ DNC</span>
                      )}
                      <span className="text-xs text-gray-400">{reply.lead.country}</span>
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      From: {reply.fromEmail ?? 'unknown'} · {new Date(reply.receivedAt).toLocaleDateString()}
                    </div>
                    {reply.snippet && (
                      <div className="text-sm text-gray-600 mt-1 truncate">{reply.snippet}</div>
                    )}
                  </div>

                  {/* Chevron */}
                  <div className="text-gray-400 shrink-0">{isExpanded ? '▲' : '▼'}</div>
                </div>

                {/* Expanded detail */}
                {isExpanded && (
                  <div className="border-t border-gray-100 bg-gray-50/50 p-4 space-y-4">
                    {/* Original draft info */}
                    <div className="text-xs text-gray-500">
                      <span className="font-medium">Original email:</span> {reply.outreachDraft.subject}
                      {reply.outreachDraft.sentAt && (
                        <> · Sent {new Date(reply.outreachDraft.sentAt).toLocaleDateString()}</>
                      )}
                    </div>

                    {/* Reply body */}
                    {reply.body && (
                      <div className="bg-white border border-gray-200 rounded-lg p-3 text-sm text-gray-700 whitespace-pre-wrap max-h-48 overflow-y-auto">
                        {reply.body}
                      </div>
                    )}

                    {/* Action taken */}
                    {reply.actionTaken && (
                      <div className="text-xs text-green-600 font-medium">
                        ✓ Action taken: {reply.actionTaken.replace(/_/g, ' ')}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {/* Re-classify */}
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-gray-500">Classify as:</span>
                        {(['INTERESTED', 'ASKED_QUESTION', 'NOT_INTERESTED', 'DO_NOT_CONTACT', 'AUTO_REPLY'] as const).map((cls) => (
                          <button
                            key={cls}
                            disabled={!!actionLoading[`classify-${reply.id}`] || reply.classification === cls}
                            onClick={() => handleClassify(reply.id, cls)}
                            className={`px-2 py-1 rounded text-xs border font-medium transition-all ${
                              reply.classification === cls
                                ? `${CLASSIFICATION_META[cls].bg} ${CLASSIFICATION_META[cls].color} cursor-default`
                                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
                            } disabled:opacity-50`}
                          >
                            {CLASSIFICATION_META[cls].label.split(' ').slice(1).join(' ')}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {/* Follow-up draft — only for interested/question replies on non-DNC leads */}
                      {!isDNC &&
                        (reply.classification === 'INTERESTED' || reply.classification === 'ASKED_QUESTION') &&
                        !reply.isProcessed && (
                          <button
                            onClick={() => handleFollowUpDraft(reply.id)}
                            disabled={!!actionLoading[`followup-${reply.id}`]}
                            className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-700 disabled:opacity-50"
                          >
                            {actionLoading[`followup-${reply.id}`]
                              ? '⟳ Generating...'
                              : '✉️ Create Follow-up Draft'}
                          </button>
                        )}

                      {/* Mark DNC */}
                      {!isDNC && (
                        <button
                          onClick={() => handleDNC(reply.lead.id, reply.lead.businessName)}
                          disabled={!!actionLoading[`dnc-${reply.lead.id}`]}
                          className="px-3 py-1.5 bg-red-50 text-red-600 border border-red-200 rounded-lg text-xs font-medium hover:bg-red-100 disabled:opacity-50"
                        >
                          {actionLoading[`dnc-${reply.lead.id}`] ? '⟳' : '⛔ Mark Do Not Contact'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
