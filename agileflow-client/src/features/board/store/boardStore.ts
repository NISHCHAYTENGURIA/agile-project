'use client';

import { create } from 'zustand';
import { TaskItem, TaskStatus } from '@/types';

export type BoardColumnStatus = 'todo' | 'in-progress' | 'review' | 'done';

export const BOARD_COLUMNS: Array<{ id: BoardColumnStatus; title: string }> = [
  { id: 'todo', title: 'TO DO' },
  { id: 'in-progress', title: 'IN PROGRESS' },
  { id: 'review', title: 'IN REVIEW' },
  { id: 'done', title: 'DONE' },
];

export type TasksByStatus = Record<BoardColumnStatus, TaskItem[]>;

function emptyColumns(): TasksByStatus {
  return {
    todo: [],
    'in-progress': [],
    review: [],
    done: [],
  };
}

function groupTasks(tasks: TaskItem[]): TasksByStatus {
  const grouped = emptyColumns();
  for (const t of tasks) {
    if (t.status in grouped) {
      grouped[t.status as BoardColumnStatus].push(t);
    }
  }
  for (const col of Object.keys(grouped) as BoardColumnStatus[]) {
    grouped[col].sort((a, b) => a.orderIndex - b.orderIndex);
  }
  return grouped;
}

function cloneBoard(board: TasksByStatus): TasksByStatus {
  return {
    todo: [...board.todo],
    'in-progress': [...board['in-progress']],
    review: [...board.review],
    done: [...board.done],
  };
}

interface BoardState {
  tasksByStatus: TasksByStatus;
  previousBoardState: TasksByStatus | null;
  onlineUserIds: string[];
  isOnline: boolean;
  pendingMutationIds: string[];
  setTasks: (tasks: TaskItem[]) => void;
  optimisticMoveTask: (
    taskId: string,
    targetStatus: BoardColumnStatus,
    orderIndex: number,
    mutationId: string
  ) => TasksByStatus;
  confirmMutation: (mutationId: string, serverTask?: TaskItem) => void;
  rollbackBoard: (snapshot: TasksByStatus, mutationId?: string) => void;
  upsertTask: (task: TaskItem) => void;
  removeTask: (taskId: string) => void;
  applyReindex: (
    status: TaskStatus,
    positions: Array<{ taskId: string; orderIndex: number; __v: number }>
  ) => void;
  setOnlineUserIds: (ids: string[]) => void;
  setIsOnline: (online: boolean) => void;
}

export const useBoardStore = create<BoardState>((set, get) => ({
  tasksByStatus: emptyColumns(),
  previousBoardState: null,
  onlineUserIds: [],
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  pendingMutationIds: [],

  setTasks: (tasks) => set({ tasksByStatus: groupTasks(tasks) }),

  optimisticMoveTask: (taskId, targetStatus, orderIndex, mutationId) => {
    const current = get().tasksByStatus;
    const snapshot = cloneBoard(current);
    const next = cloneBoard(current);

    let movedTask: TaskItem | null = null;
    for (const col of Object.keys(next) as BoardColumnStatus[]) {
      const idx = next[col].findIndex((t) => t._id === taskId);
      if (idx !== -1) {
        [movedTask] = next[col].splice(idx, 1);
        break;
      }
    }

    if (movedTask) {
      const updatedTask: TaskItem = {
        ...movedTask,
        status: targetStatus,
        orderIndex,
      };
      next[targetStatus].push(updatedTask);
      next[targetStatus].sort((a, b) => a.orderIndex - b.orderIndex);
    }

    set((state) => ({
      tasksByStatus: next,
      previousBoardState: snapshot,
      pendingMutationIds: [...state.pendingMutationIds, mutationId],
    }));

    return snapshot;
  },

  confirmMutation: (mutationId, serverTask) => {
    set((state) => {
      const pendingMutationIds = state.pendingMutationIds.filter((id) => id !== mutationId);
      if (!serverTask) {
        return { pendingMutationIds, previousBoardState: null };
      }
      const next = cloneBoard(state.tasksByStatus);
      for (const col of Object.keys(next) as BoardColumnStatus[]) {
        next[col] = next[col].filter((t) => t._id !== serverTask._id);
      }
      if (serverTask.status in next) {
        const col = serverTask.status as BoardColumnStatus;
        next[col].push(serverTask);
        next[col].sort((a, b) => a.orderIndex - b.orderIndex);
      }
      return {
        tasksByStatus: next,
        previousBoardState: null,
        pendingMutationIds,
      };
    });
  },

  rollbackBoard: (snapshot, mutationId) =>
    set((state) => ({
      tasksByStatus: snapshot,
      previousBoardState: null,
      pendingMutationIds: mutationId
        ? state.pendingMutationIds.filter((id) => id !== mutationId)
        : state.pendingMutationIds,
    })),

  upsertTask: (task) =>
    set((state) => {
      const next = cloneBoard(state.tasksByStatus);
      for (const col of Object.keys(next) as BoardColumnStatus[]) {
        next[col] = next[col].filter((t) => t._id !== task._id);
      }
      if (task.status in next) {
        const col = task.status as BoardColumnStatus;
        next[col].push(task);
        next[col].sort((a, b) => a.orderIndex - b.orderIndex);
      }
      return { tasksByStatus: next };
    }),

  removeTask: (taskId) =>
    set((state) => {
      const next = cloneBoard(state.tasksByStatus);
      for (const col of Object.keys(next) as BoardColumnStatus[]) {
        next[col] = next[col].filter((t) => t._id !== taskId);
      }
      return { tasksByStatus: next };
    }),

  applyReindex: (status, positions) =>
    set((state) => {
      if (!(status in state.tasksByStatus)) return state;
      const col = status as BoardColumnStatus;
      const posMap = new Map(positions.map((p) => [p.taskId, p]));
      const next = cloneBoard(state.tasksByStatus);
      next[col] = next[col]
        .map((t) => {
          const updated = posMap.get(t._id);
          return updated ? { ...t, orderIndex: updated.orderIndex, __v: updated.__v } : t;
        })
        .sort((a, b) => a.orderIndex - b.orderIndex);
      return { tasksByStatus: next };
    }),

  setOnlineUserIds: (onlineUserIds) => set({ onlineUserIds }),
  setIsOnline: (isOnline) => set({ isOnline }),
}));
