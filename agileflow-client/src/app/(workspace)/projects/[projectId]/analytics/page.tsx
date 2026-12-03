'use client';

import React, { use, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { BurndownChart } from '@/features/analytics/components/BurndownChart';
import { KpiSummaryRow } from '@/features/analytics/components/KpiSummaryRow';
import { TaskDistributionCharts } from '@/features/analytics/components/TaskDistributionCharts';
import { VelocityChart } from '@/features/analytics/components/VelocityChart';
import { useSprintMetrics } from '@/features/analytics/hooks/useSprintMetrics';
import { useBoardSocketSync } from '@/features/board/hooks/useBoardSocketSync';
import { apiRequest } from '@/lib/api-client';
import { ProjectDetail, Sprint } from '@/types';

export default function AnalyticsDashboardPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const [selectedSprintId, setSelectedSprintId] = useState<string>('');
  const [velocityLimit, setVelocityLimit] = useState<number>(5);

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => apiRequest<ProjectDetail>(`/projects/${projectId}`),
  });

  const { data: sprints = [] } = useQuery({
    queryKey: ['sprints', projectId],
    queryFn: () => apiRequest<Sprint[]>(`/projects/${projectId}/sprints`),
  });

  const { data: analytics, isLoading } = useSprintMetrics(
    projectId,
    selectedSprintId || undefined,
    velocityLimit
  );

  useBoardSocketSync(projectId);

  return (
    <WorkspaceShell
      projectId={projectId}
      projectKey={project?.key}
      projectTitle={project?.title}
      projectRole={project?.currentUserRole ?? null}
    >
      <div className="mx-auto w-full max-w-7xl space-y-6 p-6">
        {/* Top Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Sprint Analytics & Progress
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Real-time burndown tracking, rolling sprint velocity, and team workload distribution.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedSprintId}
              onChange={(e) => setSelectedSprintId(e.target.value)}
              aria-label="Select sprint"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="">Auto (Active / Latest Sprint)</option>
              {sprints.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.status})
                </option>
              ))}
            </select>

            <select
              value={velocityLimit}
              onChange={(e) => setVelocityLimit(Number(e.target.value))}
              aria-label="Velocity window"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value={3}>Last 3 Sprints</option>
              <option value={5}>Last 5 Sprints</option>
              <option value={10}>Last 10 Sprints</option>
            </select>
          </div>
        </div>

        {isLoading || !analytics ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          </div>
        ) : (
          <div className="space-y-6">
            <KpiSummaryRow analytics={analytics} />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <BurndownChart
                  data={analytics.burndown.series}
                  totalPoints={analytics.burndown.totalPoints}
                  sprintName={analytics.burndown.sprintName}
                />
              </div>
              <div className="lg:col-span-5">
                <VelocityChart
                  averageVelocity={analytics.velocity.averageVelocity}
                  sprints={analytics.velocity.sprints}
                />
              </div>
            </div>

            <TaskDistributionCharts distribution={analytics.distribution} />
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
