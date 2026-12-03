'use client';

import React from 'react';
import { Plus, Search, UserCheck } from 'lucide-react';
import { ProjectMember, TaskPriority } from '@/types';

interface BoardFilterBarProps {
  search: string;
  onSearchChange: (v: string) => void;
  onlyMine: boolean;
  onOnlyMineToggle: () => void;
  assigneeFilter: string;
  onAssigneeFilterChange: (v: string) => void;
  priorityFilter: TaskPriority | '';
  onPriorityFilterChange: (v: TaskPriority | '') => void;
  members: ProjectMember[];
  onCreateTask: () => void;
  canCreateTask: boolean;
}

export function BoardFilterBar({
  search,
  onSearchChange,
  onlyMine,
  onOnlyMineToggle,
  assigneeFilter,
  onAssigneeFilterChange,
  priorityFilter,
  onPriorityFilterChange,
  members,
  onCreateTask,
  canCreateTask,
}: BoardFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-6 py-2.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search key or title..."
            className="w-48 rounded-lg border border-slate-200 bg-white py-1.5 pr-2.5 pl-8 text-xs text-slate-800 outline-none focus:border-indigo-500"
          />
        </div>

        <button
          type="button"
          onClick={onOnlyMineToggle}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
            onlyMine
              ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <UserCheck className="h-3.5 w-3.5" />
          My Issues
        </button>

        <select
          value={assigneeFilter}
          onChange={(e) => onAssigneeFilterChange(e.target.value)}
          aria-label="Filter by assignee"
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
        >
          <option value="">All Assignees</option>
          <option value="unassigned">Unassigned</option>
          {members.map((m) => (
            <option key={m.userId._id} value={m.userId._id}>
              {m.userId.name}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => onPriorityFilterChange(e.target.value as TaskPriority | '')}
          aria-label="Filter by priority"
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
        >
          <option value="">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {canCreateTask && (
        <button
          type="button"
          onClick={onCreateTask}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Task
        </button>
      )}
    </div>
  );
}
