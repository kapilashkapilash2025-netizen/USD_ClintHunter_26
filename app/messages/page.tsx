'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Copy, Check, Search, Instagram, Mail, Phone, MessageSquare, Linkedin } from 'lucide-react';
import toast from 'react-hot-toast';

interface Lead {
  id: string;
  businessName: string;
  category: string;
  country: string;
  leadScore: number;
  leadClassification?: string;
  messageDraftInstagram?: string;
  messageDraftEmail?: string;
  messageDraftWhatsApp?: string;
  messageDraftLinkedIn?: string;
  followUpMessage1?: string;
  followUpMessage2?: string;
  followUpMessage3?: string;
  email?: string;
  instagramUrl?: string;
  whatsapp?: string;
}

type MessageType = 'instagram' | 'email' | 'whatsapp' | 'linkedin' | 'followup1' | 'followup2' | 'followup3';

const MESSAGE_LABELS: Record<MessageType, { label: string; icon: React.ElementType; color: string }> = {
  instagram: { label: 'Instagram DM', icon: Instagram, color: 'text-pink-600 dark:text-pink-400' },
  email: { label: 'Email', icon: Mail, color: 'text-blue-600 dark:text-blue-400' },
  whatsapp: { label: 'WhatsApp', icon: MessageSquare, color: 'text-green-600 dark:text-green-400' },
  linkedin: { label: 'LinkedIn', icon: Linkedin, color: 'text-blue-700 dark:text-blue-500' },
  followup1: { label: 'Follow-up Day 1', icon: Phone, color: 'text-orange-600 dark:text-orange-400' },
  followup2: { label: 'Follow-up Day 3', icon: Phone, color: 'text-amber-600 dark:text-amber-400' },
  followup3: { label: 'Follow-up Day 7', icon: Phone, color: 'text-yellow-600 dark:text-yellow-400' },
};

export default function MessagesPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeType, setActiveType] = useState<MessageType>('instagram');
  const [copied, setCopied] = useState<string | null>(null);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ limit: '50', ...(search && { search }) });
    const res = await fetch(`/api/leads?${params}`);
    const data = await res.json();
    setLeads((data.leads || []).filter((l: Lead) => l.messageDraftInstagram || l.messageDraftEmail));
    setLoading(false);
  }, [search]);

  useEffect(() => { fetchLeads(); }, [fetchLeads]);

  function getMessageContent(lead: Lead, type: MessageType): string {
    const map: Record<MessageType, string | undefined> = {
      instagram: lead.messageDraftInstagram,
      email: lead.messageDraftEmail,
      whatsapp: lead.messageDraftWhatsApp,
      linkedin: lead.messageDraftLinkedIn,
      followup1: lead.followUpMessage1,
      followup2: lead.followUpMessage2,
      followup3: lead.followUpMessage3,
    };
    return map[type] || '';
  }

  function copyAll() {
    const texts = leads.map(lead => {
      const msg = getMessageContent(lead, activeType);
      return msg ? `=== ${lead.businessName} ===\n${msg}` : '';
    }).filter(Boolean).join('\n\n---\n\n');
    navigator.clipboard.writeText(texts);
    toast.success(`Copied ${leads.length} messages!`);
  }

  function copyOne(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
    toast.success('Copied!');
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">📝 Outreach Messages</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {leads.length} leads with messages ready · Copy and send manually
          </p>
        </div>
        <button onClick={copyAll} className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800">
          <Copy className="w-4 h-4" /> Copy All
        </button>
      </div>

      {/* Important Notice */}
      <div className="bg-blue-50 dark:bg-blue-950 rounded-xl border border-blue-200 dark:border-blue-800 p-4">
        <p className="text-sm text-blue-800 dark:text-blue-300 font-medium">⚠️ Manual Review Required</p>
        <p className="text-sm text-blue-700 dark:text-blue-400 mt-1">
          These messages are AI-generated drafts. Always read and personalize before sending.
          Add a specific detail you noticed about their business. Never send the same message to multiple leads without editing.
        </p>
      </div>

      {/* Message Type Tabs */}
      <div className="flex flex-wrap gap-2">
        {(Object.keys(MESSAGE_LABELS) as MessageType[]).map(type => {
          const { label, icon: Icon, color } = MESSAGE_LABELS[type];
          return (
            <button
              key={type}
              onClick={() => setActiveType(type)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                activeType === type
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input type="text" placeholder="Search leads..."
          value={search} onChange={e => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>

      {/* Messages Grid */}
      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : leads.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p>No messages ready. <Link href="/analyze" className="text-blue-600 hover:underline">Analyze your leads</Link> first.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {leads.map(lead => {
            const msg = getMessageContent(lead, activeType);
            if (!msg) return null;
            return (
              <div key={lead.id} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 dark:border-gray-800">
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">{lead.businessName}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{lead.category} · {lead.country} · Score: {lead.leadScore}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link href={`/leads/${lead.id}`} className="text-xs text-blue-600 hover:underline">Profile</Link>
                    <button onClick={() => copyOne(msg, lead.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded-lg text-xs hover:bg-blue-100 dark:hover:bg-blue-900">
                      {copied === lead.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied === lead.id ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                </div>
                <pre className="px-5 py-4 text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap font-sans bg-gray-50 dark:bg-gray-800/40 max-h-48 overflow-y-auto">
                  {msg}
                </pre>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
