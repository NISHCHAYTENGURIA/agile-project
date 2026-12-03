'use client';

import React, { useMemo } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { TaskItem } from '@/types';
import { BoardColumnStatus } from '../store/boardStore';
import { TaskCard } from './TaskCard';

interface KanbanColumnProps {
  status: BoardColumnStatus;
  title: string;
  tasks: TaskItem[];
  canDrag: boolean;
  onSelectTask: (taskId: string) => void;
}

const COLUMN_ACCENT: Record<BoardColumnStatus, string> = {
  todo: 'bg-slate-400',
  'in-progress': 'bg-indigo-500',
  review: 'bg-amber-500',
  done: 'bg-emerald-500',
};

export function KanbanColumn({
  status,
  title,
  tasks,
  canDrag,
  onSelectTask,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: status,
    data: { status },
  });

  const totalPoints = useMemo(
    () => tasks.reduce((sum, t) => sum + t.storyPoints, 0),
    [tasks]
  );

  const taskIds = useMemo(() => tasks.map((t) => t._id), [tasks]);

  return (
    <div
      ref={setNodeRef}
      className={`flex min-w-[270px] flex-1 flex-col rounded-xl border transition ${
        isOver ? 'border-indigo-400 bg-indigo-50/40' : 'border-slate-200/80 bg-slate-100/80'
      }`}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between border-b border-slate-200/70 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${COLUMN_ACCENT[status]}`} />
          <h2 className="text-xs font-bold tracking-wider text-slate-700">{title}</h2>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
          <span className="rounded bg-white px-1.5 py-0.5 text-slate-700 shadow-2xs">
            {tasks.length}
          </span>
          <span>·</span>
          <span>{totalPoints} pt</span>
        </div>
      </div>

      {/* Cards List */}
      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-2.5">
        <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskCard
              key={task._id}
              task={task}
              canDrag={canDrag}
              onSelect={onSelectTask}
            />
          ))}
        </SortableContext>

        {tasks.length === 0 && (
          <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-300/70 py-8 text-[11px] font-medium text-slate-400">
            Drop tasks here
          </div>
        )}
      </div>
    </div>
  );
}
