'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest, ApiError } from '@/lib/api-client';
import { useToastStore } from '@/lib/toast-store';
import { Sprint, TaskItem, TaskStatus } from '@/types';

export function useSprintPlanning(projectId: string) {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const createSprintMutation = useMutation({
    mutationFn: (payload: { name: string; goal: string; startDate: string; endDate: string }) =>
      apiRequest<Sprint>(`/projects/${projectId}/sprints`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (sprint) => {
      queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
      pushToast({ title: `Created ${sprint.name}`, variant: 'success' });
    },
    onError: (err) => {
      pushToast({
        title: 'Cannot create sprint',
        description: err instanceof ApiError ? err.message : 'Unexpected error',
        variant: 'error',
      });
    },
  });

  const startSprintMutation = useMutation({
    mutationFn: (sprintId: string) =>
      apiRequest<Sprint>(`/projects/${projectId}/sprints/${sprintId}/start`, {
        method: 'PATCH',
        body: JSON.stringify({}),
      }),
    onSuccess: (sprint) => {
      queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      pushToast({ title: `Started ${sprint.name}`, variant: 'success' });
    },
    onError: (err) => {
      pushToast({
        title: 'Cannot start sprint',
        description: err instanceof ApiError ? err.message : 'Unexpected error',
        variant: 'error',
      });
    },
  });

  const moveTaskPlanningMutation = useMutation({
    mutationFn: (payload: {
      taskId: string;
      sprintId: string | null;
      status: TaskStatus;
      orderIndex: number;
      version: number;
    }) =>
      apiRequest<TaskItem>(`/projects/${projectId}/tasks/${payload.taskId}/move`, {
        method: 'PATCH',
        body: JSON.stringify({
          sprintId: payload.sprintId,
          status: payload.status,
          orderIndex: payload.orderIndex,
          version: payload.version,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      queryClient.invalidateQueries({ queryKey: ['analytics', projectId] });
    },
    onError: (err) => {
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      pushToast({
        title: 'Cannot move item',
        description: err instanceof ApiError ? err.message : 'Unexpected error',
        variant: 'error',
      });
    },
  });

  const updatePointsMutation = useMutation({
    mutationFn: (payload: { taskId: string; storyPoints: number; version: number }) =>
      apiRequest<TaskItem>(`/projects/${projectId}/tasks/${payload.taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          storyPoints: payload.storyPoints,
          version: payload.version,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      queryClient.invalidateQueries({ queryKey: ['analytics', projectId] });
    },
    onError: (err) => {
      pushToast({
        title: 'Cannot update story points',
        description: err instanceof ApiError ? err.message : 'Unexpected error',
        variant: 'error',
      });
    },
  });

  return {
    createSprintMutation,
    startSprintMutation,
    moveTaskPlanningMutation,
    updatePointsMutation,
  };
}
