'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnalyticsResponse } from '@/types';

const STATUS_COLORS: Record<string, string> = {
  todo: '#94a3b8',
  'in-progress': '#4f46e5',
  review: '#f59e0b',
  done: '#10b981',
  backlog: '#cbd5e1',
};

const STATUS_LABELS: Record<string, string> = {
  todo: 'To Do',
  'in-progress': 'In Progress',
  review: 'In Review',
  done: 'Done',
  backlog: 'Backlog',
};

export function TaskDistributionCharts({
  distribution,
}: {
  distribution: AnalyticsResponse['distribution'];
}) {
  const statusData = distribution.byStatus.map((item) => ({
    ...item,
    label: STATUS_LABELS[item.status] ?? item.status,
    fill: STATUS_COLORS[item.status] ?? '#64748b',
  }));

  const assigneeData = distribution.byAssignee.map((a) => ({
    name: a.name,
    completedPoints: a.completedPoints,
    remainingPoints: Math.max(0, a.storyPoints - a.completedPoints),
    taskCount: a.taskCount,
  }));

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {/* Status Donut Chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-bold text-slate-900">Task Distribution by Status</h2>
        <p className="mb-4 text-xs text-slate-500">Story points & issue count across workflow columns</p>

        {statusData.length === 0 ? (
          <div className="flex h-60 items-center justify-center text-xs text-slate-400">
            No tasks in selected sprint.
          </div>
        ) : (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="storyPoints"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                >
                  {statusData.map((entry) => (
                    <Cell key={entry.status} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number, name: string) => [`${value} pts`, name]}
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Assignee Workload Stacked Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-bold text-slate-900">Workload by Assignee</h2>
        <p className="mb-4 text-xs text-slate-500">Completed vs. remaining story points per teammate</p>

        {assigneeData.length === 0 ? (
          <div className="flex h-60 items-center justify-center text-xs text-slate-400">
            No assigned workload data in selected sprint.
          </div>
        ) : (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={assigneeData}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={95}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="completedPoints"
                  name="Completed pts"
                  stackId="workload"
                  fill="#10b981"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="remainingPoints"
                  name="Remaining pts"
                  stackId="workload"
                  fill="#6366f1"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
