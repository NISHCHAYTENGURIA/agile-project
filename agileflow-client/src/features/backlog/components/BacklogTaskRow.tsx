'use client';

import React, { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, ArrowRightLeft } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { IssueTypeIcon, PriorityBadge, StatusBadge } from '@/components/ui/Badge';
import { Sprint, TaskItem } from '@/types';

interface BacklogTaskRowProps {
  task: TaskItem;
  canPrioritize: boolean;
  sprints: Sprint[];
  onSelect: (taskId: string) => void;
  onMoveToSprint: (task: TaskItem, targetSprintId: string | null) => void;
  onUpdatePoints: (task: TaskItem, points: number) => void;
}

export function BacklogTaskRow({
  task,
  canPrioritize,
  sprints,
  onSelect,
  onMoveToSprint,
  onUpdatePoints,
}: BacklogTaskRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task._id,
    disabled: !canPrioritize,
    data: { task },
  });

  const [editingPoints, setEditingPoints] = useState(false);
  const [pointsDraft, setPointsDraft] = useState(task.storyPoints);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const commitPoints = () => {
    setEditingPoints(false);
    const val = Math.max(0, Math.min(100, Math.round(pointsDraft)));
    if (val !== task.storyPoints) {
      onUpdatePoints(task, val);
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex h-11 items-center justify-between gap-3 border-b border-slate-100 px-4 text-xs transition last:border-b-0 hover:bg-slate-50 ${
        isDragging ? 'bg-indigo-50/70 opacity-50' : 'bg-white'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <button
          type="button"
          {...(canPrioritize ? attributes : {})}
          {...(canPrioritize ? listeners : {})}
          disabled={!canPrioritize}
          className={`text-slate-300 ${
            canPrioritize ? 'cursor-grab hover:text-slate-600' : 'cursor-not-allowed opacity-40'
          }`}
          title={canPrioritize ? 'Drag to reorder or move between sprints' : 'Read-only priority'}
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>

        <IssueTypeIcon type={task.type} />
        <span className="font-mono text-[11px] font-semibold text-slate-500 shrink-0">
          {task.issueKey}
        </span>

        <button
          type="button"
          onClick={() => onSelect(task._id)}
          className="truncate text-left font-medium text-slate-900 hover:text-indigo-600"
        >
          {task.title}
        </button>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <PriorityBadge priority={task.priority} />
        <StatusBadge status={task.status} />

        {canPrioritize && (
          <div className="hidden items-center gap-1 sm:flex">
            <ArrowRightLeft className="h-3 w-3 text-slate-400" />
            <select
              value={task.sprintId ?? ''}
              onChange={(e) => onMoveToSprint(task, e.target.value || null)}
              aria-label={`Move ${task.issueKey} to sprint`}
              className="max-w-[130px] rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-medium text-slate-600 outline-none focus:border-indigo-500"
            >
              <option value="">Backlog</option>
              {sprints
                .filter((s) => s.status !== 'completed')
                .map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
            </select>
          </div>
        )}

        {editingPoints ? (
          <input
            type="number"
            min={0}
            max={100}
            autoFocus
            value={pointsDraft}
            onChange={(e) => setPointsDraft(Number(e.target.value))}
            onBlur={commitPoints}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitPoints();
              if (e.key === 'Escape') setEditingPoints(false);
            }}
            className="w-12 rounded border border-indigo-400 px-1.5 py-0.5 text-center text-[11px] font-semibold outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setPointsDraft(task.storyPoints);
              setEditingPoints(true);
            }}
            className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
            title="Click to edit story points"
          >
            {task.storyPoints} pt
          </button>
        )}

        <Avatar name={task.assignee?.name ?? null} avatar={task.assignee?.avatar ?? null} size="xs" />
      </div>
    </div>
  );
}
