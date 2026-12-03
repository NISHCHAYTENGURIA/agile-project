'use client';

import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { IssueTypeIcon, PriorityBadge } from '@/components/ui/Badge';
import { TaskItem } from '@/types';

interface TaskCardProps {
  task: TaskItem;
  canDrag: boolean;
  onSelect: (taskId: string) => void;
  isDragOverlay?: boolean;
}

export const TaskCard = React.memo(function TaskCard({
  task,
  canDrag,
  onSelect,
  isDragOverlay = false,
}: TaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task._id,
    disabled: !canDrag || isDragOverlay,
    data: { task },
  });

  const style = isDragOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
      };

  const isOverdue =
    task.dueDate && task.status !== 'done' && new Date(task.dueDate).getTime() < Date.now();

  const dueDateLabel = task.dueDate
    ? new Date(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : null;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...(canDrag ? attributes : {})}
      {...(canDrag ? listeners : {})}
      onClick={() => onSelect(task._id)}
      className={`group rounded-lg border bg-white p-3.5 shadow-2xs transition select-none ${
        isDragging ? 'opacity-40 border-indigo-400' : 'border-slate-200 hover:border-indigo-400'
      } ${canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} ${
        isDragOverlay ? 'rotate-1 shadow-lg ring-2 ring-indigo-500/30' : ''
      }`}
    >
      {/* Top row: Issue type + key + priority */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <IssueTypeIcon type={task.type} />
          <span className="font-mono text-[11px] font-semibold text-slate-500">
            {task.issueKey}
          </span>
        </div>
        <PriorityBadge priority={task.priority} />
      </div>

      {/* Middle row: 2-line clamped title */}
      <p className="mt-2 line-clamp-2 text-sm font-medium leading-snug text-slate-900">
        {task.title}
      </p>

      {/* Bottom row: Due date, Story points, Assignee */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {dueDateLabel && (
            <span
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                isOverdue ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Calendar className="h-2.5 w-2.5" />
              {dueDateLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span
            className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
            title="Story Points"
          >
            {task.storyPoints} pt
          </span>
          <Avatar
            name={task.assignee?.name ?? null}
            avatar={task.assignee?.avatar ?? null}
            size="sm"
          />
        </div>
      </div>
    </div>
  );
});
