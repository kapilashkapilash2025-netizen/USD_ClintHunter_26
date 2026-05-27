'use client';

import { useEffect, useState } from 'react';
import { Save, Eye, EyeOff, CheckCircle2, AlertTriangle, Mail, Shield } from 'lucide-react';
import toast from 'react-hot-toast';

interface Settings {
  id?: string;
  provider: string;
  apiKey?: string;
  gmailRefreshToken?: string;
  fromEmail?: string;
  fromName?: string;
  replyToEmail?: string;
  emailSignature?: string;
  dailySendLimit: number;
  minGapMinutes: number;
  sendBetween: string;
  complianceFooter: string;
  unsubscribeText: string;
}

export default function EmailSettingsPage() {
  const [settings, setSettings] = useState<Settings>({
    provider: 'resend',
    dailySendLimit: 20,
    minGapMinutes: 5,
    sendBetween: '09:00-18:00',
    complianceFooter: "If this is not relevant, please reply 'not interested' and I won't follow up.",
    unsubscribeText: "Reply 'unsubscribe' to be removed from my list.",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [newApiKey, setNewApiKey] = useState('');
  const [newGmailToken, setNewGmailToken] = useState('');

  useEffect(() => {
    fetch('/api/outreach/settings')
      .then(r => r.json())
      .then(data => {
        if (data.settings) setSettings(data.settings);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = { ...settings };
      if (newApiKey) payload.apiKey = newApiKey;
      if (newGmailToken) payload.gmailRefreshToken = newGmailToken;

      const res = await fetch('/api/outreach/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to save settings');
      } else {
        setSettings(data.settings);
        setNewApiKey('');
        setNewGmailToken('');
        toast.success('Email settings saved!');
      }
    } catch {
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  }

  function update(field: keyof Settings, value: string | number) {
    setSettings(prev => ({ ...prev, [field]: value }));
  }

  if (loading) return <div className="text-center py-12 text-gray-400">Loading settings…</div>;

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Email Settings</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Configure your email provider, limits, and compliance footer
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">

        {/* Provider */}
        <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-500" /> Email Provider
          </h2>

          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Provider</label>
            <select
              value={settings.provider}
              onChange={e => update('provider', e.target.value)}
              className="mt-1 block w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            >
              <option value="resend">Resend (recommended — free tier available)</option>
              <option value="sendgrid">SendGrid</option>
              <option value="mailgun">Mailgun</option>
              <option value="gmail">Gmail API (OAuth2)</option>
            </select>
          </div>

          {settings.provider !== 'gmail' ? (
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                API Key {settings.apiKey && <span className="text-xs text-green-500 ml-1">(configured)</span>}
              </label>
              <div className="relative mt-1">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={newApiKey}
                  onChange={e => setNewApiKey(e.target.value)}
                  placeholder={settings.apiKey ? 'Enter new key to update…' : `${settings.provider === 'resend' ? 're_' : ''}Enter API key…`}
                  className="w-full px-3 py-2 pr-10 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-1">
                {settings.provider === 'resend' && 'Get your API key at resend.com/api-keys'}
                {settings.provider === 'sendgrid' && 'Get your API key at app.sendgrid.com/settings/api_keys'}
                {settings.provider === 'mailgun' && 'Get your API key at app.mailgun.com/settings/api_security'}
              </p>
            </div>
          ) : (
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Gmail Refresh Token {settings.gmailRefreshToken && <span className="text-xs text-green-500 ml-1">(configured)</span>}
              </label>
              <input
                type="password"
                value={newGmailToken}
                onChange={e => setNewGmailToken(e.target.value)}
                placeholder={settings.gmailRefreshToken ? 'Enter new token to update…' : 'Paste Gmail OAuth2 refresh token…'}
                className="mt-1 w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
              <p className="text-xs text-gray-400 mt-1">
                Also set GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in your .env file
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">From Email *</label>
              <input
                type="email"
                value={settings.fromEmail || ''}
                onChange={e => update('fromEmail', e.target.value)}
                placeholder="you@yourdomain.com"
                required
                className="mt-1 w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">From Name *</label>
              <input
                type="text"
                value={settings.fromName || ''}
                onChange={e => update('fromName', e.target.value)}
                placeholder="Your Name"
                required
                className="mt-1 w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Reply-To Email</label>
              <input
                type="email"
                value={settings.replyToEmail || ''}
                onChange={e => update('replyToEmail', e.target.value)}
                placeholder="Same as From Email"
                className="mt-1 w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Email Signature</label>
              <input
                type="text"
                value={settings.emailSignature || ''}
                onChange={e => update('emailSignature', e.target.value)}
                placeholder="Your Name | yourwebsite.com"
                className="mt-1 w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>
          </div>
        </section>

        {/* Sending limits */}
        <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-green-500" /> Sending Limits & Safety
          </h2>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Daily Send Limit
              </label>
              <input
                type="number"
                value={settings.dailySendLimit}
                onChange={e => update('dailySendLimit', parseInt(e.target.value))}
                min={1}
                max={200}
                className="mt-1 w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
              <p className="text-xs text-gray-400 mt-1">Recommended: 15–25/day when starting</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Min Gap (minutes)
              </label>
              <input
                type="number"
                value={settings.minGapMinutes}
                onChange={e => update('minGapMinutes', parseInt(e.target.value))}
                min={1}
                max={60}
                className="mt-1 w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
              <p className="text-xs text-gray-400 mt-1">Min delay between sends</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Send Window
              </label>
              <input
                type="text"
                value={settings.sendBetween}
                onChange={e => update('sendBetween', e.target.value)}
                placeholder="09:00-18:00"
                pattern="\d{2}:\d{2}-\d{2}:\d{2}"
                className="mt-1 w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
              <p className="text-xs text-gray-400 mt-1">Format: HH:MM-HH:MM</p>
            </div>
          </div>

          <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4 text-sm">
            <div className="font-medium text-green-800 dark:text-green-300 mb-2 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> 5-Check Safety System (always active)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-green-700 dark:text-green-400">
              {[
                '✓ Valid email address exists on lead',
                '✓ Email contains business name (personalized)',
                '✓ Lead is not marked Do Not Contact',
                '✓ Daily send limit not exceeded',
                '✓ Lead quality score ≥ 50 or classified Hot/Good',
              ].map(check => (
                <div key={check}>{check}</div>
              ))}
            </div>
          </div>
        </section>

        {/* Compliance */}
        <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-500" /> Compliance Text
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            These are appended to every email automatically — required for CAN-SPAM / GDPR compliance.
          </p>

          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Opt-out Footer</label>
            <textarea
              value={settings.complianceFooter}
              onChange={e => update('complianceFooter', e.target.value)}
              rows={2}
              className="mt-1 w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white resize-none"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Unsubscribe Text</label>
            <textarea
              value={settings.unsubscribeText}
              onChange={e => update('unsubscribeText', e.target.value)}
              rows={2}
              className="mt-1 w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white resize-none"
            />
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Quick setup guide */}
      <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">🚀 Quick Setup Guide</h3>
        <div className="space-y-2 text-xs text-gray-600 dark:text-gray-400">
          <div><strong>Resend (easiest):</strong> Sign up at resend.com → API Keys → Create → paste above. Free tier: 3,000 emails/month.</div>
          <div><strong>Gmail API:</strong> Enable Gmail API in Google Cloud Console → create OAuth credentials → use the refresh token from OAuth2 playground.</div>
          <div><strong>SendGrid:</strong> Sign up at sendgrid.com → Settings → API Keys → Create with Mail Send permission.</div>
          <div><strong>Mailgun:</strong> Sign up at mailgun.com → set MAILGUN_DOMAIN in .env → paste API key above.</div>
        </div>
      </div>
    </div>
  );
}
