'use client';

import { useState, useRef } from 'react';
import { Upload, FileText, Plus, CheckCircle, AlertCircle, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { TARGET_COUNTRIES, TARGET_NICHES, LEAD_SOURCES } from '@/lib/utils/constants';

interface LeadRow {
  businessName: string;
  category: string;
  country: string;
  city?: string;
  websiteUrl?: string;
  instagramUrl?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  source: string;
  notes?: string;
}

const EMPTY_LEAD: LeadRow = {
  businessName: '', category: '', country: 'United States',
  city: '', websiteUrl: '', instagramUrl: '', email: '',
  phone: '', whatsapp: '', source: 'manual', notes: '',
};

export default function ImportPage() {
  const [tab, setTab] = useState<'manual' | 'csv' | 'bulk'>('manual');
  const [manualLead, setManualLead] = useState<LeadRow>({ ...EMPTY_LEAD });
  const [bulkText, setBulkText] = useState('');
  const [previewLeads, setPreviewLeads] = useState<LeadRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number; errors: string[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function submitLeads(leads: LeadRow[]) {
    setImporting(true);
    try {
      const res = await fetch('/api/leads/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leads }),
      });
      const data = await res.json();
      setResult(data);
      if (data.imported > 0) toast.success(`Imported ${data.imported} leads!`);
      if (data.skipped > 0) toast(`Skipped ${data.skipped} duplicates`, { icon: '⚠️' });
    } catch {
      toast.error('Import failed');
    } finally {
      setImporting(false);
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualLead.businessName || !manualLead.category || !manualLead.country) {
      toast.error('Business name, category, and country are required');
      return;
    }
    await submitLeads([manualLead]);
    setManualLead({ ...EMPTY_LEAD });
  }

  function handleCSV(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || '');
      const lines = text.split('\n').filter(Boolean);
      if (lines.length < 2) { toast.error('CSV must have header and at least one row'); return; }
      const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, '').toLowerCase());
      const leads: LeadRow[] = lines.slice(1).map(line => {
        const vals = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
        const row: Record<string, string> = {};
        headers.forEach((h, i) => { row[h] = vals[i] || ''; });
        return {
          businessName: row.businessname || row.business_name || row.name || '',
          category: row.category || row.niche || row.industry || '',
          country: row.country || 'United States',
          city: row.city || '',
          websiteUrl: row.websiteurl || row.website || row.website_url || '',
          instagramUrl: row.instagramurl || row.instagram || '',
          email: row.email || '',
          phone: row.phone || '',
          whatsapp: row.whatsapp || '',
          source: 'csv',
          notes: row.notes || '',
        };
      }).filter(l => l.businessName);
      setPreviewLeads(leads);
      toast.success(`${leads.length} leads ready to import`);
    };
    reader.readAsText(file);
  }

  function parseBulkText() {
    const lines = bulkText.split('\n').filter(Boolean);
    const leads: LeadRow[] = lines.map(line => {
      const parts = line.split('|').map(p => p.trim());
      return {
        businessName: parts[0] || line.trim(),
        category: parts[1] || 'General',
        country: parts[2] || 'United States',
        city: parts[3] || '',
        websiteUrl: parts[4] || '',
        source: 'manual',
      };
    }).filter(l => l.businessName);
    setPreviewLeads(leads);
    toast.success(`${leads.length} leads parsed`);
  }

  const tabClass = (t: string) =>
    `px-4 py-2.5 text-sm font-medium rounded-lg transition-colors ${
      tab === t
        ? 'bg-blue-600 text-white'
        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
    }`;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Import Leads</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Add leads manually, via CSV, or bulk paste</p>
      </div>

      {/* Result Banner */}
      {result && (
        <div className={`flex items-start gap-3 p-4 rounded-xl border ${result.imported > 0 ? 'bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800' : 'bg-yellow-50 dark:bg-yellow-950 border-yellow-200 dark:border-yellow-800'}`}>
          {result.imported > 0 ? <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" /> : <AlertCircle className="w-5 h-5 text-yellow-600 shrink-0 mt-0.5" />}
          <div className="flex-1">
            <p className="font-medium text-gray-900 dark:text-white">
              {result.imported > 0 ? `✅ ${result.imported} leads imported!` : 'Import complete'}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {result.skipped > 0 && `${result.skipped} duplicates skipped. `}
              {result.imported > 0 && 'Go to Analyze to score your leads.'}
            </p>
          </div>
          <button onClick={() => setResult(null)}><X className="w-4 h-4 text-gray-400" /></button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl w-fit">
        <button className={tabClass('manual')} onClick={() => setTab('manual')}>✏️ Manual Entry</button>
        <button className={tabClass('csv')} onClick={() => setTab('csv')}>📁 CSV Upload</button>
        <button className={tabClass('bulk')} onClick={() => setTab('bulk')}>📋 Bulk Paste</button>
      </div>

      {/* Manual Form */}
      {tab === 'manual' && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-5">Add Single Lead</h2>
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Business Name *</label>
                <input value={manualLead.businessName} onChange={e => setManualLead(p => ({ ...p, businessName: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="ABC Dental Clinic" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Contact Person</label>
                <input value={manualLead.category} onChange={e => setManualLead(p => ({ ...p, category: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="John Smith" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Category/Niche *</label>
                <select value={manualLead.category} onChange={e => setManualLead(p => ({ ...p, category: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" required>
                  <option value="">Select niche...</option>
                  {TARGET_NICHES.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Country *</label>
                <select value={manualLead.country} onChange={e => setManualLead(p => ({ ...p, country: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" required>
                  {TARGET_COUNTRIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">City</label>
                <input value={manualLead.city} onChange={e => setManualLead(p => ({ ...p, city: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="New York" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Source</label>
                <select value={manualLead.source} onChange={e => setManualLead(p => ({ ...p, source: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500">
                  {LEAD_SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Website URL</label>
                <input value={manualLead.websiteUrl} onChange={e => setManualLead(p => ({ ...p, websiteUrl: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="https://..." />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Instagram URL</label>
                <input value={manualLead.instagramUrl} onChange={e => setManualLead(p => ({ ...p, instagramUrl: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="https://instagram.com/..." />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
                <input type="email" value={manualLead.email} onChange={e => setManualLead(p => ({ ...p, email: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="owner@business.com" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">WhatsApp</label>
                <input value={manualLead.whatsapp} onChange={e => setManualLead(p => ({ ...p, whatsapp: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="+1234567890" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notes</label>
              <textarea value={manualLead.notes} onChange={e => setManualLead(p => ({ ...p, notes: e.target.value }))} rows={2}
                className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Any additional context..." />
            </div>
            <button type="submit" disabled={importing}
              className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium disabled:opacity-50">
              <Plus className="w-4 h-4" /> {importing ? 'Importing...' : 'Add Lead'}
            </button>
          </form>
        </div>
      )}

      {/* CSV Upload */}
      {tab === 'csv' && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
          <h2 className="font-semibold text-gray-900 dark:text-white">Upload CSV File</h2>
          <div className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-8 text-center cursor-pointer hover:border-blue-400 transition-colors"
            onClick={() => fileRef.current?.click()}>
            <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            <p className="text-gray-600 dark:text-gray-400 font-medium">Click to upload CSV</p>
            <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Columns: businessName, category, country, city, websiteUrl, instagramUrl, email, phone, notes</p>
            <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleCSV} />
          </div>
          {previewLeads.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{previewLeads.length} leads ready</p>
                <button onClick={() => submitLeads(previewLeads)} disabled={importing}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium disabled:opacity-50">
                  {importing ? 'Importing...' : 'Import All'}
                </button>
              </div>
              <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden max-h-48 overflow-y-auto">
                {previewLeads.slice(0, 10).map((lead, i) => (
                  <div key={i} className="flex items-center gap-4 px-4 py-2 text-sm border-b border-gray-100 dark:border-gray-800 last:border-0">
                    <span className="font-medium text-gray-800 dark:text-gray-200">{lead.businessName}</span>
                    <span className="text-gray-500 dark:text-gray-400">{lead.category}</span>
                    <span className="text-gray-400 dark:text-gray-500">{lead.country}</span>
                  </div>
                ))}
                {previewLeads.length > 10 && <p className="text-center text-sm text-gray-400 py-2">+{previewLeads.length - 10} more</p>}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bulk Paste */}
      {tab === 'bulk' && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
          <h2 className="font-semibold text-gray-900 dark:text-white">Bulk Paste</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Paste business names, one per line. Format: <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded">Business Name | Category | Country | City | Website</code>
          </p>
          <textarea
            value={bulkText}
            onChange={e => setBulkText(e.target.value)}
            rows={10}
            className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
            placeholder={`The Coffee House | Restaurant | United States | New York | https://coffeehouse.com
Glow Salon | Salon | United Kingdom | London | https://glowsalon.co.uk
Dr. Smith Dental | Dental | Canada | Toronto | https://drsmith.ca`}
          />
          <div className="flex gap-3">
            <button onClick={parseBulkText} className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800">
              Preview ({bulkText.split('\n').filter(Boolean).length} lines)
            </button>
            {previewLeads.length > 0 && (
              <button onClick={() => submitLeads(previewLeads)} disabled={importing}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium disabled:opacity-50">
                {importing ? 'Importing...' : `Import ${previewLeads.length} Leads`}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tips */}
      <div className="bg-blue-50 dark:bg-blue-950 rounded-xl border border-blue-200 dark:border-blue-800 p-5">
        <h3 className="text-sm font-semibold text-blue-800 dark:text-blue-300 mb-3">💡 Where to Find USD-Paying Leads</h3>
        <div className="grid grid-cols-2 gap-2 text-sm text-blue-700 dark:text-blue-400">
          <p>{'• Google Maps: search "[niche] in [US city]"'}</p>
          <p>• Instagram: search #[niche][city]</p>
          <p>• Upwork: browse project postings</p>
          <p>• Reddit: r/entrepreneur, r/smallbusiness</p>
          <p>• LinkedIn: filter by industry + country</p>
          <p>• Yelp / TripAdvisor business listings</p>
          <p>• Facebook Groups for business owners</p>
          <p>• Local business directories (.com.au, .co.uk)</p>
        </div>
      </div>
    </div>
  );
}
