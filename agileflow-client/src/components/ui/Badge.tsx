'use client';

import React from 'react';
import { Bug, CheckSquare, Bookmark } from 'lucide-react';
import { TaskPriority, TaskStatus, TaskType } from '@/types';

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const styles: Record<TaskPriority, string> = {
    critical: 'bg-rose-50 text-rose-700 border-rose-200',
    high: 'bg-amber-50 text-amber-700 border-amber-200',
    medium: 'bg-sky-50 text-sky-700 border-sky-200',
    low: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${styles[priority]}`}
    >
      {priority}
    </span>
  );
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  const styles: Record<TaskStatus, string> = {
    backlog: 'bg-slate-100 text-slate-600',
    todo: 'bg-slate-100 text-slate-700',
    'in-progress': 'bg-indigo-50 text-indigo-700',
    review: 'bg-amber-50 text-amber-700',
    done: 'bg-emerald-50 text-emerald-700',
  };

  const labels: Record<TaskStatus, string> = {
    backlog: 'Backlog',
    todo: 'To Do',
    'in-progress': 'In Progress',
    review: 'In Review',
    done: 'Done',
  };

  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

export function IssueTypeIcon({ type }: { type: TaskType }) {
  if (type === 'bug') {
    return <Bug className="h-3.5 w-3.5 text-rose-500 shrink-0" aria-label="Bug" />;
  }
  if (type === 'story') {
    return <Bookmark className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-label="Story" />;
  }
  return <CheckSquare className="h-3.5 w-3.5 text-sky-600 shrink-0" aria-label="Task" />;
}
