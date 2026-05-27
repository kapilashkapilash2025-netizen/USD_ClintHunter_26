'use client';

/**
 * Phase 5 – Replies page: Gmail thread-reply tracker + legacy manual log.
 * Tab 1: Gmail thread replies (RepliesWorkspace) — Phase 5 main feature
 * Tab 2: Legacy manual reply log — kept for backward compatibility
 */

import { Suspense, useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Inbox, CheckCircle2, ChevronLeft, ChevronRight, Plus, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from '@/lib/utils/date';
import RepliesWorkspace from '@/components/replies-workspace';

interface Reply {
  id: string;
  leadId: string;
  body: string;
  fromEmail?: string;
  fromName?: string;
  subject?: string;
  classification?: string;
  classificationConfidence?: number;
  summary?: string;
  actionTaken?: string;
  isProcessed: boolean;
  receivedAt: string;
  lead: {
    id: string;
    businessName: string;
    category: string;
    country: string;
    email?: string;
    leadScore: number;
  };
}

const CLASSIFICATION_STYLES: Record<string, { label: string; color: string; emoji: string }> = {
  interested: { label: 'Interested', color: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300', emoji: '🔥' },
  asked_price: { label: 'Asked Price', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300', emoji: '💰' },
  asked_demo: { label: 'Wants Demo', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300', emoji: '🎨' },
  needs_info: { label: 'Needs Info', color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300', emoji: '❓' },
  auto_reply: { label: 'Auto-Reply', color: 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400', emoji: '🤖' },
  not_interested: { label: 'Not Interested', color: 'bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-300', emoji: '❌' },
  later: { label: 'Later', color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300', emoji: '⏰' },
};

// Log new reply form
function LogReplyForm({ prefillLeadId, onSuccess }: { prefillLeadId?: string; onSuccess: () => void }) {
  const [leadId, setLeadId] = useState(prefillLeadId || '');
  const [replyBody, setReplyBody] = useState('');
  const [fromEmail, setFromEmail] = useState('');
  const [fromName, setFromName] = useState('');
  const [subject, setSubject] = useState('');
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(Boolean(prefillLeadId));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!leadId || !replyBody) return;
    setLoading(true);
    try {
      const res = await fetch('/api/outreach/replies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId, replyBody, fromEmail, fromName, subject }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to log reply');
      } else {
        toast.success(`Reply logged as: ${data.classification?.label?.replace(/_/g, ' ')}`);
        setReplyBody('');
        setShow(false);
        onSuccess();
      }
    } catch {
      toast.error('Failed to log reply');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        onClick={() => setShow(!show)}
        className="flex items-center gap-2 px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
      >
        <Plus className="w-4 h-4" /> Log Reply
      </button>
      {show && (
        <form onSubmit={handleSubmit} className="mt-4 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-3">
          <h3 className="font-semibold text-gray-900 dark:text-white">Log Inbound Reply</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500">Lead ID *</label>
              <input
                value={leadId}
                onChange={e => setLeadId(e.target.value)}
                placeholder="e.g. cuid123..."
                required
                className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500">From Email</label>
              <input
                value={fromEmail}
                onChange={e => setFromEmail(e.target.value)}
                placeholder="their@email.com"
                className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500">From Name</label>
              <input
                value={fromName}
                onChange={e => setFromName(e.target.value)}
                placeholder="John Smith"
                className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500">Subject</label>
              <input
                value={subject}
                onChange={e => setSubject(e.target.value)}
                placeholder="Re: Quick idea for..."
                className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700"
              />
            </div>
          </div>
          <div>
            <label className="text-xs text-gray-500">Reply Body *</label>
            <textarea
              value={replyBody}
              onChange={e => setReplyBody(e.target.value)}
              required
              rows={5}
              placeholder="Paste the reply content here..."
              className="w-full mt-1 px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 resize-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
            >
              {loading ? 'Classifying…' : 'Log & Classify Reply'}
            </button>
            <button type="button" onClick={() => setShow(false)} className="px-4 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg">
              Cancel
            </button>
          </div>
          <p className="text-xs text-gray-400">
            The AI classifier will automatically detect intent: interested, asked price, demo request, not interested, etc.
          </p>
        </form>
      )}
    </div>
  );
}

function RepliesPageInner() {
  const searchParams = useSearchParams();
  const prefillLeadId = searchParams.get('leadId') || undefined;
  const [activeTab, setActiveTab] = useState<'gmail' | 'manual'>('gmail');

  // All hooks must be declared before any conditional return (Rules of Hooks)
  const [replies, setReplies] = useState<Reply[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [showProcessed, setShowProcessed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Reply | null>(null);
  const [markingDone, setMarkingDone] = useState<string | null>(null);

  const LIMIT = 20;

  const fetchReplies = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(LIMIT),
        processed: showProcessed ? 'true' : 'false',
      });
      const res = await fetch(`/api/outreach/replies?${params}`);
      const data = await res.json();
      setReplies(data.replies || []);
      setTotal(data.total || 0);
    } catch {
      /* no-op */
    } finally {
      setLoading(false);
    }
  }, [page, showProcessed]);

  useEffect(() => { fetchReplies(); }, [fetchReplies]);

  // Phase 5 tab switcher — conditional return is safe after all hooks
  if (activeTab === 'gmail') {
    return (
      <div className="space-y-4">
        <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700 pb-0">
          <button
            onClick={() => setActiveTab('gmail')}
            className="px-4 py-2 text-sm font-medium text-blue-600 border-b-2 border-blue-600 -mb-px"
          >
            📬 Gmail Thread Replies
          </button>
          <button
            onClick={() => setActiveTab('manual')}
            className="px-4 py-2 text-sm font-medium text-gray-500 hover:text-gray-700"
          >
            📝 Manual Log
          </button>
        </div>
        <RepliesWorkspace />
      </div>
    );
  }

  // Legacy manual tab continues below...

  async function markProcessed(reply: Reply, actionTaken: string) {
    setMarkingDone(reply.id);
    try {
      await fetch(`/api/outreach/replies/${reply.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isProcessed: true, actionTaken }),
      });
      toast.success('Marked as processed');
      fetchReplies();
      setSelected(null);
    } catch {
      toast.error('Failed to update');
    } finally {
      setMarkingDone(null);
    }
  }

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-6">
      <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700 pb-0">
        <button
          onClick={() => setActiveTab('gmail')}
          className="px-4 py-2 text-sm font-medium text-gray-500 hover:text-gray-700"
        >
          📬 Gmail Thread Replies
        </button>
        <button
          onClick={() => setActiveTab('manual')}
          className="px-4 py-2 text-sm font-medium text-blue-600 border-b-2 border-blue-600 -mb-px"
        >
          📝 Manual Log
        </button>
      </div>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reply Inbox</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} {showProcessed ? '' : 'unprocessed '}repl{total !== 1 ? 'ies' : 'y'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 cursor-pointer">
            <input
              type="checkbox"
              checked={showProcessed}
              onChange={e => setShowProcessed(e.target.checked)}
              className="rounded"
            />
            Show processed
          </label>
          <LogReplyForm prefillLeadId={prefillLeadId} onSuccess={fetchReplies} />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading…</div>
      ) : replies.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
          <Inbox className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <div className="text-gray-500 dark:text-gray-400">
            {showProcessed ? 'No processed replies' : 'No unprocessed replies — great job!'}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* List */}
          <div className="space-y-2">
            {replies.map(reply => {
              const cls = CLASSIFICATION_STYLES[reply.classification || ''];
              return (
                <div
                  key={reply.id}
                  onClick={() => setSelected(reply)}
                  className={`bg-white dark:bg-gray-800 rounded-xl border cursor-pointer hover:shadow-md transition p-4 ${
                    selected?.id === reply.id
                      ? 'border-blue-500 ring-2 ring-blue-300'
                      : 'border-gray-200 dark:border-gray-700'
                  } ${reply.isProcessed ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        {cls && (
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cls.color}`}>
                            {cls.emoji} {cls.label}
                          </span>
                        )}
                        {reply.classificationConfidence && (
                          <span className="text-xs text-gray-400">{reply.classificationConfidence}% conf.</span>
                        )}
                        {reply.isProcessed && (
                          <span className="text-xs text-gray-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Done</span>
                        )}
                      </div>
                      <div className="text-sm font-semibold text-gray-900 dark:text-white">{reply.lead.businessName}</div>
                      <div className="text-xs text-gray-500 truncate mt-0.5">{reply.summary}</div>
                      <div className="text-xs text-gray-400 mt-1">
                        {reply.fromEmail && <span>{reply.fromEmail} · </span>}
                        {format(new Date(reply.receivedAt), 'MMM d, HH:mm')}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="flex items-center gap-1 px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40">
                  <ChevronLeft className="w-4 h-4" /> Prev
                </button>
                <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="flex items-center gap-1 px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40">
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Detail */}
          {selected ? (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 sticky top-4 self-start space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900 dark:text-white">{selected.lead.businessName}</h3>
                <Link href={`/leads/${selected.leadId}`} className="text-xs text-blue-500 hover:underline flex items-center gap-1">
                  <ExternalLink className="w-3 h-3" /> Lead Profile
                </Link>
              </div>

              {selected.classification && CLASSIFICATION_STYLES[selected.classification] && (
                <div className={`rounded-lg p-3 ${CLASSIFICATION_STYLES[selected.classification].color}`}>
                  <div className="font-semibold text-sm">{CLASSIFICATION_STYLES[selected.classification].emoji} {CLASSIFICATION_STYLES[selected.classification].label}</div>
                  <div className="text-xs mt-1 opacity-80">{selected.summary}</div>
                </div>
              )}

              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 text-sm whitespace-pre-wrap text-gray-800 dark:text-gray-200">
                {selected.body}
              </div>

              {!selected.isProcessed && (
                <div className="space-y-2 pt-1">
                  <p className="text-xs text-gray-400 font-medium">Mark as processed:</p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { action: 'prepare_proposal', label: '📄 Prepare Proposal' },
                      { action: 'prepare_demo', label: '🎨 Prepare Demo' },
                      { action: 'schedule_call', label: '📞 Schedule Call' },
                      { action: 'ask_requirements', label: '❓ Ask Requirements' },
                      { action: 'follow_up_later', label: '⏰ Follow Up Later' },
                      { action: 'mark_not_interested', label: '❌ Not Interested' },
                    ].map(item => (
                      <button
                        key={item.action}
                        onClick={() => markProcessed(selected, item.action)}
                        disabled={markingDone === selected.id}
                        className="px-3 py-1.5 text-xs border border-gray-200 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {selected.isProcessed && (
                <div className="text-sm text-green-600 dark:text-green-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Processed — action: {selected.actionTaken?.replace(/_/g, ' ') || 'none'}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-10 flex items-center justify-center text-gray-400 text-sm">
              Select a reply to view and process
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function RepliesPage() {
  return (
    <Suspense fallback={<div className="text-center py-12 text-gray-400">Loading replies…</div>}>
      <RepliesPageInner />
    </Suspense>
  );
}
