'use client';

import React, { useMemo, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest, ApiError } from '@/lib/api-client';
import { useToastStore } from '@/lib/toast-store';
import { TaskItem, TaskPriority } from '@/types';
import { handleBoardDragEnd } from '../hooks/useKanbanDnd';
import { BOARD_COLUMNS, BoardColumnStatus, useBoardStore } from '../store/boardStore';
import { KanbanColumn } from './KanbanColumn';
import { TaskCard } from './TaskCard';

interface KanbanBoardProps {
  projectId: string;
  canDrag: boolean;
  searchFilter: string;
  assigneeFilter: string;
  priorityFilter: TaskPriority | '';
  onlyMineUserId?: string | null;
  onSelectTask: (taskId: string) => void;
}

export function KanbanBoard({
  projectId,
  canDrag,
  searchFilter,
  assigneeFilter,
  priorityFilter,
  onlyMineUserId,
  onSelectTask,
}: KanbanBoardProps) {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const tasksByStatus = useBoardStore((s) => s.tasksByStatus);
  const optimisticMoveTask = useBoardStore((s) => s.optimisticMoveTask);
  const confirmMutation = useBoardStore((s) => s.confirmMutation);
  const rollbackBoard = useBoardStore((s) => s.rollbackBoard);
  const upsertTask = useBoardStore((s) => s.upsertTask);

  const [activeTask, setActiveTask] = useState<TaskItem | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    })
  );

  const moveMutation = useMutation({
    mutationFn: (payload: {
      taskId: string;
      status: BoardColumnStatus;
      orderIndex: number;
      sprintId: string | null;
      version: number;
      mutationId: string;
    }) =>
      apiRequest<TaskItem>(`/projects/${projectId}/tasks/${payload.taskId}/move`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: payload.status,
          orderIndex: payload.orderIndex,
          sprintId: payload.sprintId,
          version: payload.version,
          mutationId: payload.mutationId,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['analytics', projectId] });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409 && err.details.length > 0) {
        const winningTask = err.details[0] as TaskItem;
        upsertTask(winningTask);
        pushToast({
          title: 'Version conflict resolved',
          description: 'Task was updated by another teammate. Synced to latest server state.',
          variant: 'warning',
        });
        return;
      }
      if (err instanceof ApiError) {
        pushToast({
          title: 'Cannot move task',
          description: err.message,
          variant: 'error',
        });
      } else {
        pushToast({
          title: 'Network error',
          description: 'Unable to move task while offline. Reverted to previous state.',
          variant: 'error',
        });
      }
    },
  });

  const filteredByStatus = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    const filterList = (list: TaskItem[]) =>
      list.filter((t) => {
        if (q && !t.title.toLowerCase().includes(q) && !t.issueKey.toLowerCase().includes(q)) {
          return false;
        }
        if (onlyMineUserId && t.assigneeId !== onlyMineUserId) {
          return false;
        }
        if (assigneeFilter === 'unassigned' && t.assigneeId !== null) {
          return false;
        }
        if (assigneeFilter && assigneeFilter !== 'unassigned' && t.assigneeId !== assigneeFilter) {
          return false;
        }
        if (priorityFilter && t.priority !== priorityFilter) {
          return false;
        }
        return true;
      });

    return {
      todo: filterList(tasksByStatus.todo),
      'in-progress': filterList(tasksByStatus['in-progress']),
      review: filterList(tasksByStatus.review),
      done: filterList(tasksByStatus.done),
    };
  }, [tasksByStatus, searchFilter, assigneeFilter, priorityFilter, onlyMineUserId]);

  const handleDragStart = (event: DragStartEvent) => {
    const task = event.active.data.current?.task as TaskItem | undefined;
    setActiveTask(task ?? null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveTask(null);
    if (!canDrag) return;
    await handleBoardDragEnd(event, tasksByStatus, {
      optimisticMove: optimisticMoveTask,
      confirmMutation,
      rollback: rollbackBoard,
      mutateMoveApi: (payload) => moveMutation.mutateAsync(payload),
    });
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex flex-1 gap-4 overflow-x-auto bg-slate-100/70 p-6">
        {BOARD_COLUMNS.map((col) => (
          <KanbanColumn
            key={col.id}
            status={col.id}
            title={col.title}
            tasks={filteredByStatus[col.id]}
            canDrag={canDrag}
            onSelectTask={onSelectTask}
          />
        ))}
      </div>

      <DragOverlay>
        {activeTask ? (
          <div className="w-[270px]">
            <TaskCard task={activeTask} canDrag={false} onSelect={() => {}} isDragOverlay />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
