'use client';

import { DragEndEvent } from '@dnd-kit/core';
import { v4 as uuidv4 } from 'uuid';
import { TaskItem } from '@/types';
import { BoardColumnStatus, TasksByStatus } from '../store/boardStore';

const STEP = 1024;

export function calculateNewOrderIndex(
  targetColumnTasks: TaskItem[],
  targetIndex: number
): number {
  if (targetColumnTasks.length === 0) {
    return STEP;
  }
  if (targetIndex <= 0) {
    return targetColumnTasks[0].orderIndex / 2;
  }
  if (targetIndex >= targetColumnTasks.length) {
    return targetColumnTasks[targetColumnTasks.length - 1].orderIndex + STEP;
  }

  const prev = targetColumnTasks[targetIndex - 1].orderIndex;
  const next = targetColumnTasks[targetIndex].orderIndex;
  return (prev + next) / 2;
}

export async function handleBoardDragEnd(
  event: DragEndEvent,
  tasksByStatus: TasksByStatus,
  actions: {
    optimisticMove: (
      taskId: string,
      status: BoardColumnStatus,
      orderIndex: number,
      mutationId: string
    ) => TasksByStatus;
    confirmMutation: (mutationId: string, serverTask?: TaskItem) => void;
    rollback: (snapshot: TasksByStatus, mutationId: string) => void;
    mutateMoveApi: (payload: {
      taskId: string;
      status: BoardColumnStatus;
      orderIndex: number;
      sprintId: string | null;
      version: number;
      mutationId: string;
    }) => Promise<TaskItem>;
  }
) {
  const { active, over } = event;
  if (!over) return;

  const activeTask = active.data.current?.task as TaskItem | undefined;
  if (!activeTask) return;

  const overStatus =
    (over.data.current?.status as BoardColumnStatus | undefined) ??
    (['todo', 'in-progress', 'review', 'done'].includes(String(over.id))
      ? (String(over.id) as BoardColumnStatus)
      : undefined);

  if (!overStatus) return;

  // Exclude dragged card so same-column index math never averages the card with itself
  const destinationCards = (tasksByStatus[overStatus] ?? [])
    .filter((t) => t._id !== activeTask._id)
    .sort((a, b) => a.orderIndex - b.orderIndex);

  const overTaskIndex = destinationCards.findIndex((t) => t._id === over.id);
  const insertIndex = overTaskIndex === -1 ? destinationCards.length : overTaskIndex;
  const newOrderIndex = calculateNewOrderIndex(destinationCards, insertIndex);

  if (activeTask.status === overStatus && activeTask.orderIndex === newOrderIndex) {
    return;
  }

  const mutationId = uuidv4();
  const snapshot = actions.optimisticMove(activeTask._id, overStatus, newOrderIndex, mutationId);

  try {
    const updatedTask = await actions.mutateMoveApi({
      taskId: activeTask._id,
      status: overStatus,
      orderIndex: newOrderIndex,
      sprintId: activeTask.sprintId,
      version: activeTask.__v,
      mutationId,
    });
    actions.confirmMutation(mutationId, updatedTask);
  } catch {
    actions.rollback(snapshot, mutationId);
  }
}
