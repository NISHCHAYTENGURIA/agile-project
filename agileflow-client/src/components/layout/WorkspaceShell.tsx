'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Layers,
  Kanban,
  ListTodo,
  BarChart3,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { apiRequest } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';
import { formatRoleLabel } from '@/lib/permissions';
import { disconnectSocket } from '@/lib/socket';
import { EffectiveRole } from '@/types';

interface WorkspaceShellProps {
  projectId?: string;
  projectKey?: string;
  projectTitle?: string;
  projectRole?: EffectiveRole | null;
  isOnline?: boolean;
  children: React.ReactNode;
}

export function WorkspaceShell({
  projectId,
  projectKey,
  projectTitle,
  projectRole,
  isOnline = true,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', body: JSON.stringify({}) });
    } catch {
      // ignore network error on logout
    } finally {
      disconnectSocket();
      clearSession();
      router.replace('/login');
    }
  };

  const navItems = projectId
    ? [
        {
          label: 'Active Board',
          href: `/projects/${projectId}/board`,
          icon: Kanban,
        },
        {
          label: 'Backlog & Sprints',
          href: `/projects/${projectId}/backlog`,
          icon: ListTodo,
        },
        {
          label: 'Analytics',
          href: `/projects/${projectId}/analytics`,
          icon: BarChart3,
        },
        {
          label: 'Settings & Team',
          href: `/projects/${projectId}/settings`,
          icon: Settings,
        },
      ]
    : [];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
        <div className="flex items-center gap-4">
          <Link href="/projects" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600">
              <Layers className="h-4 w-4 text-white" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900">AgileFlow</span>
          </Link>

          <span className="text-slate-300">/</span>

          <Link
            href="/projects"
            className="flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-indigo-600"
          >
            <FolderKanban className="h-3.5 w-3.5" />
            Projects
          </Link>

          {projectTitle && (
            <>
              <span className="text-slate-300">/</span>
              <div className="flex items-center gap-2">
                {projectKey && (
                  <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700">
                    {projectKey}
                  </span>
                )}
                <span className="max-w-[180px] truncate text-xs font-semibold text-slate-900 sm:max-w-xs">
                  {projectTitle}
                </span>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          {!isOnline ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
              <WifiOff className="h-3 w-3" />
              Offline
            </span>
          ) : (
            <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 sm:inline-flex">
              <Wifi className="h-3 w-3" />
              Live
            </span>
          )}

          {projectRole && (
            <span className="hidden rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 sm:inline-flex">
              {formatRoleLabel(projectRole)}
            </span>
          )}

          {user && (
            <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
              <Avatar name={user.name} avatar={user.avatar} size="md" />
              <div className="hidden text-left md:block">
                <p className="text-xs font-semibold text-slate-900 leading-none">{user.name}</p>
                <p className="mt-0.5 text-[10px] font-medium text-slate-500">{user.role}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="ml-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex flex-1">
        {projectId && (
          <aside
            className={`hidden shrink-0 flex-col border-r border-slate-200 bg-white transition-all md:flex ${
              collapsed ? 'w-16' : 'w-60'
            }`}
          >
            <div className="flex flex-1 flex-col gap-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                    title={item.label}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </div>

            {/* Mobile/Compact footer toggle */}
            <div className="border-t border-slate-200 p-2">
              <button
                type="button"
                onClick={() => setCollapsed((c) => !c)}
                className="flex w-full items-center justify-center rounded-lg py-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </button>
            </div>
          </aside>
        )}

        <main className="flex min-w-0 flex-1 flex-col">
          {/* Mobile Project Nav */}
          {projectId && (
            <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 md:hidden">
              {navItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
                      active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
