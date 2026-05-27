'use client';

import { useState, useEffect } from 'react';
import { Zap, CheckCircle, AlertCircle, BarChart3 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function AnalyzePage() {
  const [unanalyzed, setUnanalyzed] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ analyzed: number } | null>(null);

  useEffect(() => {
    fetch('/api/leads?limit=1&page=1')
      .then(r => r.json())
      .then(d => setUnanalyzed(d.total || 0));
  }, []);

  async function analyzeAll() {
    setAnalyzing(true);
    setProgress(0);
    try {
      const res = await fetch('/api/leads/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analyzeAll: true }),
      });
      const data = await res.json();
      setResult(data);
      setProgress(100);
      toast.success(`Analyzed ${data.analyzed} leads!`);
    } catch {
      toast.error('Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Analyze Leads</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Score all leads for USD payment potential, urgency, and recommended services
        </p>
      </div>

      {/* Main Card */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center mx-auto mb-4">
          <Zap className="w-8 h-8 text-blue-600 dark:text-blue-400" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">AI Lead Analysis Engine</h2>
        <p className="text-gray-500 dark:text-gray-400 mb-6">
          Analyzes every lead for: USD payment potential, problems detected, recommended service, personalized messages, and proposal drafts.
        </p>

        {result ? (
          <div className="bg-green-50 dark:bg-green-950 rounded-xl p-6 mb-6">
            <CheckCircle className="w-8 h-8 text-green-600 mx-auto mb-2" />
            <p className="text-lg font-bold text-green-800 dark:text-green-300">
              ✅ {result.analyzed} leads analyzed!
            </p>
            <p className="text-sm text-green-600 dark:text-green-400 mt-1">
              Check the Opportunities page to see your best USD leads.
            </p>
          </div>
        ) : analyzing ? (
          <div className="mb-6">
            <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mb-3">
              <div className="h-full bg-blue-600 rounded-full animate-pulse" style={{ width: '60%' }} />
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 animate-pulse">Analyzing leads... This may take a moment.</p>
          </div>
        ) : null}

        <button
          onClick={analyzeAll}
          disabled={analyzing}
          className="flex items-center gap-2 px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold mx-auto disabled:opacity-50"
        >
          <Zap className={`w-5 h-5 ${analyzing ? 'animate-spin' : ''}`} />
          {analyzing ? 'Analyzing...' : 'Analyze All Leads Now'}
        </button>
      </div>

      {/* What it does */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
        <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-blue-600" />
          What the analyzer does
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {[
            { icon: '🌍', title: 'USD Country Score', desc: 'Rates country by USD payment likelihood' },
            { icon: '🏪', title: 'Niche Score', desc: 'Rates business type by willingness to pay' },
            { icon: '🔍', title: 'Problem Detection', desc: 'Finds missing website, booking, menu, etc.' },
            { icon: '💰', title: 'Budget Estimation', desc: 'Estimates realistic project value' },
            { icon: '🎯', title: 'Service Match', desc: 'Matches best service to each lead' },
            { icon: '📝', title: 'Message Generation', desc: 'Creates personalized outreach messages' },
            { icon: '📋', title: 'Proposal Draft', desc: 'Generates ready-to-send proposal' },
            { icon: '🏷️', title: 'Lead Classification', desc: 'Hot / Good / Medium / Low Priority' },
          ].map(({ icon, title, desc }) => (
            <div key={title} className="flex gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <span className="text-xl">{icon}</span>
              <div>
                <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{title}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AI API Notice */}
      <div className="bg-amber-50 dark:bg-amber-950 rounded-xl border border-amber-200 dark:border-amber-800 p-5">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Running in Smart Rule-Based Mode</p>
            <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">
              Currently using intelligent rule-based scoring. To upgrade to full AI analysis with Claude or OpenAI,
              add your API key in Settings and update <code className="bg-amber-100 dark:bg-amber-900 px-1 rounded">lib/ai/message-generator.ts</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
