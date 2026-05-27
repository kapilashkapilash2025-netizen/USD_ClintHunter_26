'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Clock, CheckCircle2, RefreshCw, ChevronLeft, ChevronRight, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { format, isPast } from '@/lib/utils/date';

interface Task {
  id: string;
  leadId: string;
  taskType: string;
  title: string;
  description?: string;
  dueDate?: string;
  priority: string;
  status: string;
  completedAt?: string;
  notes?: string;
  lead: {
    id: string;
    businessName: string;
    category: string;
    country: string;
    email?: string;
    leadScore: number;
    emailStatus?: string;
    replyStatus?: string;
  };
}

const PRIORITY_COLORS: Record<string, string> = {
  high: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  medium: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300',
  low: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
};

const TASK_TYPE_EMOJI: Record<string, string> = {
  prepare_proposal: '📄',
  prepare_demo: '🎨',
  ask_requirements: '❓',
  schedule_call: '📞',
  send_followup: '📧',
  review_reply: '📬',
  mark_won: '🏆',
  mark_lost: '❌',
};

export default function FollowUpsPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [updating, setUpdating] = useState<string | null>(null);

  const LIMIT = 20;

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(LIMIT),
        status: showAll ? 'all' : 'pending',
      });
      const res = await fetch(`/api/outreach/followups?${params}`);
      const data = await res.json();
      setTasks(data.tasks || []);
      setTotal(data.total || 0);
    } catch {
      /* no-op */
    } finally {
      setLoading(false);
    }
  }, [page, showAll]);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  async function handleGenerateDue() {
    setGenerating(true);
    try {
      const res = await fetch('/api/outreach/followups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generateDue: true }),
      });
      const data = await res.json();
      if (data.generated > 0) {
        toast.success(`Generated ${data.generated} follow-up draft${data.generated !== 1 ? 's' : ''} — check the draft queue`);
        fetchTasks();
      } else {
        toast('No follow-up emails due yet (need 2+ days with no reply)');
      }
    } catch {
      toast.error('Failed to generate follow-ups');
    } finally {
      setGenerating(false);
    }
  }

  async function handleUpdateTask(taskId: string, status: 'done' | 'skipped', notes?: string) {
    setUpdating(taskId);
    try {
      await fetch(`/api/outreach/followups/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, notes }),
      });
      toast.success(status === 'done' ? 'Task marked complete' : 'Task skipped');
      fetchTasks();
    } catch {
      toast.error('Failed to update task');
    } finally {
      setUpdating(null);
    }
  }

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Follow-up Queue</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} {showAll ? '' : 'pending '}task{total !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 cursor-pointer">
            <input
              type="checkbox"
              checked={showAll}
              onChange={e => setShowAll(e.target.checked)}
              className="rounded"
            />
            Show all
          </label>
          <button
            onClick={handleGenerateDue}
            disabled={generating}
            className="flex items-center gap-2 px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
          >
            {generating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
            Generate Due Follow-ups
          </button>
        </div>
      </div>

      {/* Info box */}
      <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl p-4 text-sm text-yellow-800 dark:text-yellow-300">
        <div className="font-medium mb-1 flex items-center gap-2"><AlertCircle className="w-4 h-4" /> How follow-ups work</div>
        After sending an initial email, a follow-up task is created. After 2 days with no reply, click &quot;Generate Due Follow-ups&quot; to create draft emails for those leads.
        After 5 days, a final &quot;last message&quot; follow-up draft is auto-queued. Max 3 emails per lead.
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading…</div>
      ) : tasks.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
          <CheckCircle2 className="w-10 h-10 text-green-400 mx-auto mb-3" />
          <div className="text-gray-500 dark:text-gray-400">
            {showAll ? 'No tasks found' : 'No pending tasks — all caught up!'}
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {tasks.map(task => {
              const overdue = task.dueDate && isPast(new Date(task.dueDate)) && task.status === 'pending';
              return (
                <div
                  key={task.id}
                  className={`bg-white dark:bg-gray-800 rounded-xl border p-5 ${
                    overdue
                      ? 'border-red-300 dark:border-red-700 bg-red-50/30 dark:bg-red-900/10'
                      : 'border-gray-200 dark:border-gray-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-base">{TASK_TYPE_EMOJI[task.taskType] || '📋'}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PRIORITY_COLORS[task.priority]}`}>
                          {task.priority} priority
                        </span>
                        {task.status !== 'pending' && (
                          <span className="text-xs text-gray-400 capitalize">{task.status}</span>
                        )}
                        {overdue && (
                          <span className="text-xs text-red-600 dark:text-red-400 font-medium flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" /> Overdue
                          </span>
                        )}
                      </div>
                      <div className="font-semibold text-gray-900 dark:text-white">{task.title}</div>
                      {task.description && (
                        <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{task.description}</div>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                        <Link href={`/leads/${task.leadId}`} className="hover:text-blue-500 transition">
                          {task.lead.businessName} · {task.lead.category} · Score {task.lead.leadScore}
                        </Link>
                        {task.dueDate && (
                          <span className={overdue ? 'text-red-500' : ''}>
                            Due: {format(new Date(task.dueDate), 'MMM d, yyyy')}
                          </span>
                        )}
                      </div>
                    </div>
                    {task.status === 'pending' && (
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {task.taskType === 'send_followup' && (
                          <Link
                            href="/outreach/drafts?status=pending"
                            className="text-xs px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
                          >
                            View Draft
                          </Link>
                        )}
                        <button
                          onClick={() => handleUpdateTask(task.id, 'done')}
                          disabled={updating === task.id}
                          className="text-xs px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg transition"
                        >
                          {updating === task.id ? '…' : '✓ Done'}
                        </button>
                        <button
                          onClick={() => handleUpdateTask(task.id, 'skipped')}
                          disabled={updating === task.id}
                          className="text-xs px-3 py-1.5 border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition text-gray-600 dark:text-gray-400"
                        >
                          Skip
                        </button>
                      </div>
                    )}
                    {task.status === 'done' && (
                      <div className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400 flex-shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                        {task.completedAt ? format(new Date(task.completedAt), 'MMM d') : 'Done'}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="flex items-center gap-1 px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40">
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <span className="text-sm text-gray-500">Page {page} of {totalPages} · {total} total</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="flex items-center gap-1 px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40">
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
