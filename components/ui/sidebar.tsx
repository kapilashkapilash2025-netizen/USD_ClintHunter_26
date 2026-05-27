'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  LayoutDashboard, Users, Upload, Zap, Star, MessageSquare,
  Kanban, FileText, BarChart3, Settings, Sun, Moon, DollarSign,
  Mail, Send, Inbox, Clock, ChevronDown, ChevronRight,
} from 'lucide-react';
import clsx from 'clsx';
import { useState } from 'react';

const mainNavItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/opportunities', label: 'Opportunities 🔥', icon: Star },
  { href: '/leads', label: 'All Leads', icon: Users },
  { href: '/import', label: 'Import Leads', icon: Upload },
  { href: '/analyze', label: 'Analyze', icon: Zap },
  { href: '/messages', label: 'Messages', icon: MessageSquare },
  { href: '/pipeline', label: 'Pipeline', icon: Kanban },
  { href: '/proposals', label: 'Proposals', icon: FileText },
  { href: '/reports', label: 'Reports', icon: BarChart3 },
];

const outreachNavItems = [
  { href: '/outreach', label: 'Overview', icon: Mail, exact: true },
  { href: '/outreach/drafts', label: 'Draft Queue', icon: FileText },
  { href: '/outreach/sent', label: 'Sent', icon: Send },
  { href: '/outreach/replies', label: 'Replies', icon: Inbox },
  { href: '/outreach/followups', label: 'Follow-ups', icon: Clock },
];

export function Sidebar() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const isOutreachActive = pathname.startsWith('/outreach') || pathname.startsWith('/settings/email');
  const [outreachOpen, setOutreachOpen] = useState(isOutreachActive);

  return (
    <aside className="w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex flex-col h-screen sticky top-0 shrink-0">
      {/* Logo */}
      <div className="p-6 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-bold text-sm leading-tight text-gray-900 dark:text-white">USD Client</p>
            <p className="font-bold text-sm leading-tight text-blue-600">Hunter AI</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 overflow-y-auto space-y-1">
        {/* Main nav */}
        {mainNavItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/');
          return (
            <Link
              key={href}
              href={href}
              className={clsx(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                active
                  ? 'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-400'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </Link>
          );
        })}

        {/* Divider */}
        <div className="pt-2 pb-1">
          <p className="px-3 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
            Email Outreach
          </p>
        </div>

        {/* Outreach section */}
        {outreachNavItems.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname === href || pathname.startsWith(href + '/');
          return (
            <Link
              key={href}
              href={href}
              className={clsx(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                active
                  ? 'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-400'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </Link>
          );
        })}

        {/* Settings */}
        <div className="pt-2">
          {[
            { href: '/settings/email', label: 'Email Settings', icon: Settings },
            { href: '/settings', label: 'App Settings', icon: Settings },
          ].map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={clsx(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  active
                    ? 'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-400'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-800">
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 w-full px-2 py-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
        </button>
        <p className="text-xs text-gray-400 dark:text-gray-600 mt-2 px-2">
          v3.0 · Phase 5: Reply Tracking
        </p>
      </div>
    </aside>
  );
}
