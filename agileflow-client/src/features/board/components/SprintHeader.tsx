'use client';

import React, { useState } from 'react';
import { CalendarClock, CheckCircle2, History, Target } from 'lucide-react';
import { PermissionGate } from '@/components/guards/PermissionGate';
import { Avatar } from '@/components/ui/Avatar';
import { EffectiveRole, ProjectMember, Sprint } from '@/types';
import { CompleteSprintModal } from './CompleteSprintModal';

interface SprintHeaderProps {
  projectId: string;
  sprint: Sprint | null;
  plannedSprints: Sprint[];
  members: ProjectMember[];
  onlineUserIds: string[];
  userRole: EffectiveRole | null;
  onOpenActivity: () => void;
}

export function SprintHeader({
  projectId,
  sprint,
  plannedSprints,
  members,
  onlineUserIds,
  userRole,
  onOpenActivity,
}: SprintHeaderProps) {
  const [isCompleteOpen, setIsCompleteOpen] = useState(false);

  const daysRemaining = sprint
    ? Math.max(0, Math.ceil((new Date(sprint.endDate).getTime() - Date.now()) / 86400000))
    : 0;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h1 className="truncate text-base font-bold text-slate-900">
              {sprint ? sprint.name : 'Active Scrum Board'}
            </h1>
            {sprint && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                <CalendarClock className="h-3 w-3" />
                {daysRemaining}d left
              </span>
            )}
          </div>
          {sprint?.goal && (
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
              <Target className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{sprint.goal}</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-3">
          {/* Live Online Presence Avatars */}
          <div className="hidden items-center gap-2 sm:flex">
            <span className="text-[11px] font-medium text-slate-400">Online:</span>
            <div className="flex -space-x-1.5">
              {members
                .filter((m) => onlineUserIds.includes(m.userId._id))
                .slice(0, 5)
                .map((m) => (
                  <Avatar
                    key={m.userId._id}
                    name={m.userId.name}
                    avatar={m.userId.avatar}
                    size="sm"
                    online
                  />
                ))}
              {members.filter((m) => onlineUserIds.includes(m.userId._id)).length === 0 && (
                <span className="text-[11px] text-slate-400">Only you</span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenActivity}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <History className="h-3.5 w-3.5 text-slate-500" />
            Activity
          </button>

          {sprint && (
            <PermissionGate permission="sprint:manage" projectRole={userRole}>
              <button
                type="button"
                onClick={() => setIsCompleteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Complete Sprint
              </button>
            </PermissionGate>
          )}
        </div>
      </div>

      {sprint && (
        <CompleteSprintModal
          isOpen={isCompleteOpen}
          onClose={() => setIsCompleteOpen(false)}
          projectId={projectId}
          sprint={sprint}
          plannedSprints={plannedSprints}
        />
      )}
    </>
  );
}
