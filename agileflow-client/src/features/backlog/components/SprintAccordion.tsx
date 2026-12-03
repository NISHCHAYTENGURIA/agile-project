'use client';

import React, { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { ChevronDown, ChevronRight, Play, CheckCircle2 } from 'lucide-react';
import { PermissionGate } from '@/components/guards/PermissionGate';
import { EffectiveRole, Sprint, TaskItem } from '@/types';
import { BacklogTaskRow } from './BacklogTaskRow';

interface SprintAccordionProps {
  sprint: Sprint;
  tasks: TaskItem[];
  allSprints: Sprint[];
  userRole: EffectiveRole | null;
  canPrioritize: boolean;
  onStartSprint: (sprintId: string) => void;
  onCompleteSprint: (sprint: Sprint) => void;
  onSelectTask: (taskId: string) => void;
  onMoveToSprint: (task: TaskItem, targetSprintId: string | null) => void;
  onUpdatePoints: (task: TaskItem, points: number) => void;
}

export function SprintAccordion({
  sprint,
  tasks,
  allSprints,
  userRole,
  canPrioritize,
  onStartSprint,
  onCompleteSprint,
  onSelectTask,
  onMoveToSprint,
  onUpdatePoints,
}: SprintAccordionProps) {
  const [expanded, setExpanded] = useState(true);
  const { setNodeRef, isOver } = useDroppable({
    id: `sprint:${sprint._id}`,
    data: { containerType: 'sprint', sprintId: sprint._id },
  });

  const totalPoints = tasks.reduce((sum, t) => sum + t.storyPoints, 0);
  const todoPts = tasks.filter((t) => t.status === 'todo').reduce((s, t) => s + t.storyPoints, 0);
  const progPts = tasks
    .filter((t) => t.status === 'in-progress' || t.status === 'review')
    .reduce((s, t) => s + t.storyPoints, 0);
  const donePts = tasks.filter((t) => t.status === 'done').reduce((s, t) => s + t.storyPoints, 0);

  const dateRange = `${new Date(sprint.startDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })} – ${new Date(sprint.endDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })}`;

  return (
    <div
      ref={setNodeRef}
      className={`overflow-hidden rounded-xl border bg-white transition ${
        isOver
          ? 'border-indigo-500 ring-2 ring-indigo-500/20'
          : sprint.status === 'active'
            ? 'border-indigo-200'
            : 'border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70"
          >
            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          <span className="text-sm font-bold text-slate-900">{sprint.name}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
              sprint.status === 'active'
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-indigo-100 text-indigo-700'
            }`}
          >
            {sprint.status}
          </span>
          <span className="text-xs text-slate-500">· {dateRange}</span>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-1.5 text-[11px] font-semibold sm:flex">
            <span className="rounded bg-slate-200/70 px-2 py-0.5 text-slate-700">
              {todoPts} todo
            </span>
            <span className="rounded bg-indigo-50 px-2 py-0.5 text-indigo-700">
              {progPts} active
            </span>
            <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700">
              {donePts} done
            </span>
            <span className="text-slate-400">({totalPoints} pts)</span>
          </div>

          <PermissionGate permission="sprint:manage" projectRole={userRole}>
            {sprint.status === 'planned' ? (
              <button
                type="button"
                onClick={() => onStartSprint(sprint._id)}
                disabled={tasks.length === 0}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                title={tasks.length === 0 ? 'Add at least 1 task before starting' : 'Start Sprint'}
              >
                <Play className="h-3 w-3" />
                Start Sprint
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onCompleteSprint(sprint)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                Complete Sprint
              </button>
            )}
          </PermissionGate>
        </div>
      </div>

      {expanded && (
        <div>
          <SortableContext items={tasks.map((t) => t._id)} strategy={verticalListSortingStrategy}>
            {tasks.map((task) => (
              <BacklogTaskRow
                key={task._id}
                task={task}
                canPrioritize={canPrioritize}
                sprints={allSprints}
                onSelect={onSelectTask}
                onMoveToSprint={onMoveToSprint}
                onUpdatePoints={onUpdatePoints}
              />
            ))}
          </SortableContext>

          {tasks.length === 0 && (
            <div className="px-4 py-6 text-center text-xs text-slate-400">
              Plan this sprint by dragging issues here from the Product Backlog.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
