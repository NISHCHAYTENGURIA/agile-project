'use client';

import React, { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api-client';
import { useToastStore } from '@/lib/toast-store';
import { Sprint, TaskItem } from '@/types';
import { BacklogTaskRow } from './BacklogTaskRow';

interface BacklogListProps {
  projectId: string;
  tasks: TaskItem[];
  sprints: Sprint[];
  canPrioritize: boolean;
  onSelectTask: (taskId: string) => void;
  onMoveToSprint: (task: TaskItem, targetSprintId: string | null) => void;
  onUpdatePoints: (task: TaskItem, points: number) => void;
}

export function BacklogList({
  projectId,
  tasks,
  sprints,
  canPrioritize,
  onSelectTask,
  onMoveToSprint,
  onUpdatePoints,
}: BacklogListProps) {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const [expanded, setExpanded] = useState(true);
  const [quickTitle, setQuickTitle] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const { setNodeRef, isOver } = useDroppable({
    id: 'backlog',
    data: { containerType: 'backlog', sprintId: null },
  });

  const quickAddMutation = useMutation({
    mutationFn: (title: string) =>
      apiRequest<TaskItem>(`/projects/${projectId}/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          sprintId: null,
          type: 'story',
          priority: 'medium',
          storyPoints: 3,
        }),
      }),
    onSuccess: () => {
      setQuickTitle('');
      setIsAdding(false);
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
    },
    onError: (err) => {
      pushToast({
        title: 'Cannot create backlog item',
        description: err instanceof ApiError ? err.message : 'Unexpected error',
        variant: 'error',
      });
    },
  });

  const totalPoints = tasks.reduce((sum, t) => sum + t.storyPoints, 0);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickTitle.trim().length < 3) return;
    quickAddMutation.mutate(quickTitle.trim());
  };

  return (
    <div
      ref={setNodeRef}
      className={`overflow-hidden rounded-xl border bg-white transition ${
        isOver ? 'border-indigo-500 ring-2 ring-indigo-500/20' : 'border-slate-200'
      }`}
    >
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70"
          >
            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          <span className="text-sm font-bold text-slate-900">Product Backlog</span>
          <span className="text-xs text-slate-500">
            ({tasks.length} {tasks.length === 1 ? 'issue' : 'issues'} · {totalPoints} pts)
          </span>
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
                sprints={sprints}
                onSelect={onSelectTask}
                onMoveToSprint={onMoveToSprint}
                onUpdatePoints={onUpdatePoints}
              />
            ))}
          </SortableContext>

          {tasks.length === 0 && (
            <div className="px-4 py-6 text-center text-xs text-slate-400">
              Your product backlog is empty.
            </div>
          )}

          {/* Inline quick-add bar */}
          <div className="border-t border-slate-100 bg-slate-50/40 px-4 py-2.5">
            {isAdding ? (
              <form onSubmit={handleQuickSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  autoFocus
                  required
                  minLength={3}
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder="What needs to be built?"
                  className="flex-1 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="submit"
                  disabled={quickAddMutation.isPending}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-200/70"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600"
              >
                <Plus className="h-3.5 w-3.5" />
                Create issue...
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
