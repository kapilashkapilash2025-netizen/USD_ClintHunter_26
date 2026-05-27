'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Send, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { format } from '@/lib/utils/date';

interface Draft {
  id: string;
  leadId: string;
  subject: string;
  body: string;
  sequence: number;
  approvalStatus: string;
  sentAt?: string;
  sentVia?: string;
  messageId?: string;
  createdAt: string;
  lead: {
    id: string;
    businessName: string;
    contactPerson?: string;
    category: string;
    country: string;
    email?: string;
    leadScore: number;
    emailStatus?: string;
    replyStatus?: string;
  };
}

const REPLY_STATUS_COLORS: Record<string, string> = {
  interested: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  asked_price: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  asked_demo: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  not_interested: 'bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-300',
  auto_reply: 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400',
  later: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300',
  needs_info: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
};

export default function SentPage() {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Draft | null>(null);

  const LIMIT = 20;

  const fetchSent = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/outreach/drafts?status=sent&page=${page}&limit=${LIMIT}`);
      const data = await res.json();
      setDrafts(data.drafts || []);
      setTotal(data.total || 0);
    } catch {
      /* no-op */
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { fetchSent(); }, [fetchSent]);

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Sent Emails</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} email{total !== 1 ? 's' : ''} sent — track replies and follow-ups
          </p>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading…</div>
      ) : drafts.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
          <Send className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <div className="text-gray-500 dark:text-gray-400">No emails sent yet</div>
          <p className="text-sm text-gray-400 mt-1">
            <Link href="/outreach/drafts" className="text-blue-500 hover:underline">Review and approve drafts</Link> first
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Table */}
          <div className="space-y-2">
            {drafts.map(draft => (
              <div
                key={draft.id}
                onClick={() => setSelected(draft)}
                className={`bg-white dark:bg-gray-800 rounded-xl border cursor-pointer hover:shadow-md transition p-4 ${
                  selected?.id === draft.id
                    ? 'border-blue-500 ring-2 ring-blue-300'
                    : 'border-gray-200 dark:border-gray-700'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 font-medium">
                        Seq {draft.sequence}
                      </span>
                      {draft.lead.replyStatus && (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${REPLY_STATUS_COLORS[draft.lead.replyStatus] || ''}`}>
                          {draft.lead.replyStatus.replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                      {draft.lead.businessName}
                    </div>
                    <div className="text-xs text-gray-500 truncate">{draft.subject}</div>
                    <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-400">
                      <span>{draft.lead.email}</span>
                      <span>via {draft.sentVia || '?'}</span>
                      {draft.sentAt && <span>{format(new Date(draft.sentAt), 'MMM d, HH:mm')}</span>}
                    </div>
                  </div>
                  {!draft.lead.replyStatus && (
                    <span className="text-xs text-gray-400 flex-shrink-0">Awaiting reply</span>
                  )}
                </div>
              </div>
            ))}

            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="flex items-center gap-1 px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" /> Prev
                </button>
                <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="flex items-center gap-1 px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Detail panel */}
          {selected ? (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 sticky top-4 self-start space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900 dark:text-white">{selected.lead.businessName}</h3>
                <Link href={`/leads/${selected.leadId}`} className="text-xs text-blue-500 hover:underline flex items-center gap-1">
                  <ExternalLink className="w-3 h-3" /> Lead Profile
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs text-gray-400">Sent to</div>
                  <div className="font-medium">{selected.lead.email}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Sent via</div>
                  <div className="font-medium capitalize">{selected.sentVia || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Sent at</div>
                  <div className="font-medium">
                    {selected.sentAt ? format(new Date(selected.sentAt), 'MMM d yyyy, HH:mm') : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400">Sequence</div>
                  <div className="font-medium">Email #{selected.sequence}</div>
                </div>
                {selected.messageId && (
                  <div className="col-span-2">
                    <div className="text-xs text-gray-400">Message ID</div>
                    <div className="font-mono text-xs truncate">{selected.messageId}</div>
                  </div>
                )}
              </div>

              <div className="border border-gray-200 dark:border-gray-600 rounded-lg overflow-hidden">
                <div className="text-xs font-medium text-gray-400 px-3 py-2 bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-600">
                  {selected.subject}
                </div>
                <div className="p-3 text-sm" dangerouslySetInnerHTML={{ __html: selected.body || '' }} />
              </div>

              <div className="pt-1 flex gap-2">
                <Link
                  href={`/outreach/replies?leadId=${selected.leadId}`}
                  className="flex-1 text-center py-2 text-sm bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition"
                >
                  + Log Reply
                </Link>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-10 flex items-center justify-center text-gray-400 text-sm">
              Click an email to view details
            </div>
          )}
        </div>
      )}
    </div>
  );
}
