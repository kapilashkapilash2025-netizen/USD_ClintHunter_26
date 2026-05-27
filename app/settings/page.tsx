'use client';

import { useState } from 'react';
import { Settings, Key, Database, Download, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function SettingsPage() {
  const [apiKey, setApiKey] = useState('');
  const [apiProvider, setApiProvider] = useState<'anthropic' | 'openai'>('anthropic');
  const [yourName, setYourName] = useState('');
  const [yourWebsite, setYourWebsite] = useState('');
  const [dailyLeadTarget, setDailyLeadTarget] = useState(100);

  function saveSettings() {
    localStorage.setItem('usd_hunter_settings', JSON.stringify({ apiKey, apiProvider, yourName, yourWebsite, dailyLeadTarget }));
    toast.success('Settings saved!');
  }

  const exportAll = () => {
    window.open('/api/leads/export?type=all', '_blank');
    toast.success('Downloading all leads CSV...');
  };

  const exportHot = () => {
    window.open('/api/leads/export?type=hot', '_blank');
    toast.success('Downloading hot leads CSV...');
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">⚙️ Settings</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Configure your USD Client Hunter AI</p>
      </div>

      {/* Profile */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Settings className="w-5 h-5 text-blue-600" />
          <h2 className="font-semibold text-gray-900 dark:text-white">Your Profile</h2>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Your Name</label>
            <input value={yourName} onChange={e => setYourName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Your name (used in proposals)" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Your Website</label>
            <input value={yourWebsite} onChange={e => setYourWebsite(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="https://yourwebsite.com" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Daily Lead Target</label>
            <input type="number" value={dailyLeadTarget} onChange={e => setDailyLeadTarget(Number(e.target.value))}
              className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
        </div>
      </div>

      {/* AI API Key */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Key className="w-5 h-5 text-purple-600" />
          <h2 className="font-semibold text-gray-900 dark:text-white">AI API Key (Optional)</h2>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Currently running in smart rule-based mode. Add an API key to enable full AI-powered analysis with Claude or GPT-4.
        </p>
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Provider</label>
            <select value={apiProvider} onChange={e => setApiProvider(e.target.value as 'anthropic' | 'openai')}
              className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="anthropic">Anthropic (Claude)</option>
              <option value="openai">OpenAI (GPT-4)</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">API Key</label>
            <input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="sk-ant-... or sk-..." />
          </div>
        </div>
        <div className="mt-3 bg-amber-50 dark:bg-amber-950 rounded-lg p-3">
          <p className="text-xs text-amber-700 dark:text-amber-400">
            To activate: Add <code>ANTHROPIC_API_KEY</code> or <code>OPENAI_API_KEY</code> to your <code>.env</code> file and update <code>lib/ai/message-generator.ts</code> to call the real API.
          </p>
        </div>
      </div>

      {/* Export */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Database className="w-5 h-5 text-green-600" />
          <h2 className="font-semibold text-gray-900 dark:text-white">Data Export</h2>
        </div>
        <div className="flex gap-3">
          <button onClick={exportAll} className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800">
            <Download className="w-4 h-4" /> All Leads CSV
          </button>
          <button onClick={exportHot} className="flex items-center gap-2 px-4 py-2 border border-orange-200 dark:border-orange-800 rounded-lg text-sm text-orange-700 dark:text-orange-300 hover:bg-orange-50 dark:hover:bg-orange-950">
            <Download className="w-4 h-4" /> Hot Leads CSV
          </button>
        </div>
      </div>

      {/* Save */}
      <button onClick={saveSettings}
        className="w-full px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold">
        Save Settings
      </button>

      {/* Tech Stack Info */}
      <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Tech Stack</h3>
        <div className="grid grid-cols-2 gap-2 text-xs text-gray-500 dark:text-gray-400">
          <p>• Next.js 14 (App Router)</p>
          <p>• TypeScript</p>
          <p>• Tailwind CSS</p>
          <p>• Prisma ORM</p>
          <p>• SQLite (local)</p>
          <p>• PostgreSQL-ready</p>
          <p>• Rule-based AI scoring</p>
          <p>• Claude/OpenAI-compatible</p>
        </div>
      </div>
    </div>
  );
}
