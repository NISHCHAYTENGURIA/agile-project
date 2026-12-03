'use client';

import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api-client';
import { AnalyticsResponse } from '@/types';

export function useSprintMetrics(projectId: string, sprintId?: string, velocityLimit = 5) {
  const params = new URLSearchParams();
  if (sprintId) params.set('sprintId', sprintId);
  params.set('velocityLimit', String(velocityLimit));

  return useQuery({
    queryKey: ['analytics', projectId, sprintId ?? 'default', velocityLimit],
    queryFn: () =>
      apiRequest<AnalyticsResponse>(`/projects/${projectId}/analytics?${params.toString()}`),
    enabled: Boolean(projectId),
  });
}
