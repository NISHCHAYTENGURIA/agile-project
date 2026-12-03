'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { X, History } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { apiRequest } from '@/lib/api-client';
import { ActivityLogEntry } from '@/types';

interface ActivityFeedDrawerProps {
  projectId: string;
  isOpen: boolean;
  onClose: () => void;
}

export function ActivityFeedDrawer({ projectId, isOpen, onClose }: ActivityFeedDrawerProps) {
  const { data: logs = [] } = useQuery({
    queryKey: ['activity', projectId],
    queryFn: () => apiRequest<ActivityLogEntry[]>(`/projects/${projectId}/activity?limit=40`),
    enabled: isOpen,
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">Live Project Activity</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {logs.length === 0 ? (
            <p className="text-xs text-slate-400">No activity recorded yet.</p>
          ) : (
            logs.map((log) => (
              <div
                key={log._id}
                className="flex items-start gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs"
              >
                <Avatar name={log.userId?.name} avatar={log.userId?.avatar} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-slate-800">
                    <span className="font-semibold">{log.userId?.name ?? 'Teammate'}</span>{' '}
                    <span className="font-mono text-[11px] text-indigo-600">{log.action}</span>
                  </p>
                  {log.metadata && Object.keys(log.metadata).length > 0 && (
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {log.metadata.issueKey ? `${String(log.metadata.issueKey)} · ` : ''}
                      {log.metadata.from !== undefined && log.metadata.to !== undefined
                        ? `${String(log.metadata.from)} → ${String(log.metadata.to)}`
                        : log.metadata.sprintName
                          ? String(log.metadata.sprintName)
                          : log.metadata.title
                            ? String(log.metadata.title)
                            : ''}
                    </p>
                  )}
                  <p className="mt-1 text-[10px] text-slate-400">
                    {new Date(log.timestamp).toLocaleString()}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
