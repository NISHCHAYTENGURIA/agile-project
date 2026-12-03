'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSocket } from '@/lib/socket';
import { useToastStore } from '@/lib/toast-store';
import { TaskItem, TaskStatus } from '@/types';
import { useBoardStore } from '../store/boardStore';

export function useBoardSocketSync(projectId: string, activeSprintId?: string | null) {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  useEffect(() => {
    const updateOnlineState = () => {
      const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
      useBoardStore.getState().setIsOnline(online);
      if (online) {
        queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
        queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
      }
    };

    window.addEventListener('online', updateOnlineState);
    window.addEventListener('offline', updateOnlineState);
    return () => {
      window.removeEventListener('online', updateOnlineState);
      window.removeEventListener('offline', updateOnlineState);
    };
  }, [projectId, queryClient]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !projectId) return;

    const joinRoom = () => {
      socket.emit(
        'join_project_room',
        { projectId },
        (ack?: { success: boolean; onlineUserIds?: string[] }) => {
          if (ack?.success && ack.onlineUserIds) {
            useBoardStore.getState().setOnlineUserIds(ack.onlineUserIds);
          }
        }
      );
    };

    if (socket.connected) {
      joinRoom();
    }

    const onReconnect = () => {
      joinRoom();
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
    };

    const onPresence = (payload: { onlineUserIds?: string[] }) => {
      if (payload.onlineUserIds) {
        useBoardStore.getState().setOnlineUserIds(payload.onlineUserIds);
      }
    };

    const onTaskCreated = (payload: { task?: TaskItem }) => {
      if (payload.task && (!activeSprintId || payload.task.sprintId === activeSprintId)) {
        useBoardStore.getState().upsertTask(payload.task);
      }
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      queryClient.invalidateQueries({ queryKey: ['analytics', projectId] });
    };

    const onTaskUpdated = (payload: { task?: TaskItem }) => {
      if (payload.task) {
        if (activeSprintId && payload.task.sprintId !== activeSprintId) {
          useBoardStore.getState().removeTask(payload.task._id);
        } else {
          useBoardStore.getState().upsertTask(payload.task);
        }
      }
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      queryClient.invalidateQueries({ queryKey: ['analytics', projectId] });
    };

    const onTaskMoved = (payload: { mutationId?: string | null; task?: TaskItem }) => {
      const store = useBoardStore.getState();
      if (payload.mutationId && store.pendingMutationIds.includes(payload.mutationId)) {
        return;
      }
      if (payload.task) {
        if (activeSprintId && payload.task.sprintId !== activeSprintId) {
          store.removeTask(payload.task._id);
        } else {
          store.upsertTask(payload.task);
        }
      }
      queryClient.invalidateQueries({ queryKey: ['analytics', projectId] });
    };

    const onTaskDeleted = (payload: { deletedTaskId?: string }) => {
      if (payload.deletedTaskId) {
        useBoardStore.getState().removeTask(payload.deletedTaskId);
      }
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      queryClient.invalidateQueries({ queryKey: ['analytics', projectId] });
    };

    const onSprintUpdated = (payload: { action?: string }) => {
      queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      queryClient.invalidateQueries({ queryKey: ['analytics', projectId] });
      if (payload.action === 'STARTED' || payload.action === 'COMPLETED') {
        pushToast({
          title: `Sprint ${payload.action.toLowerCase()}`,
          description: 'Board synchronized with latest sprint state.',
          variant: 'info',
        });
      }
    };

    const onBoardReindexed = (payload: {
      status: TaskStatus;
      positions: Array<{ taskId: string; orderIndex: number; __v: number }>;
    }) => {
      useBoardStore.getState().applyReindex(payload.status, payload.positions);
    };

    const onActivityLogged = () => {
      queryClient.invalidateQueries({ queryKey: ['activity', projectId] });
    };

    socket.on('connect', onReconnect);
    socket.on('presence_updated', onPresence);
    socket.on('task_created', onTaskCreated);
    socket.on('task_updated', onTaskUpdated);
    socket.on('task_moved', onTaskMoved);
    socket.on('task_deleted', onTaskDeleted);
    socket.on('sprint_updated', onSprintUpdated);
    socket.on('board_reindexed', onBoardReindexed);
    socket.on('activity_logged', onActivityLogged);

    return () => {
      socket.emit('leave_project_room', { projectId });
      socket.off('connect', onReconnect);
      socket.off('presence_updated', onPresence);
      socket.off('task_created', onTaskCreated);
      socket.off('task_updated', onTaskUpdated);
      socket.off('task_moved', onTaskMoved);
      socket.off('task_deleted', onTaskDeleted);
      socket.off('sprint_updated', onSprintUpdated);
      socket.off('board_reindexed', onBoardReindexed);
      socket.off('activity_logged', onActivityLogged);
    };
  }, [projectId, activeSprintId, queryClient, pushToast]);
}
