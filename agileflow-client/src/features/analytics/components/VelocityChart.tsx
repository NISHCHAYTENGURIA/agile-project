'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface VelocityChartProps {
  averageVelocity: number;
  sprints: Array<{
    sprintId: string;
    name: string;
    committedPoints: number;
    completedPoints: number;
  }>;
}

export function VelocityChart({ averageVelocity, sprints }: VelocityChartProps) {
  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Team Velocity</h2>
          <p className="text-xs text-slate-500">
            Average: <span className="font-semibold text-emerald-600">{averageVelocity} pts</span>{' '}
            per completed sprint
          </p>
        </div>
      </div>

      {sprints.length === 0 ? (
        <div className="flex h-64 items-center justify-center text-xs text-slate-400">
          Complete at least one sprint to calculate team velocity.
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sprints} margin={{ top: 5, right: 16, left: -12, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  borderRadius: '8px',
                  borderColor: '#e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <ReferenceLine
                y={averageVelocity}
                stroke="#10b981"
                strokeDasharray="4 4"
                label={{ value: 'Avg', position: 'right', fontSize: 10, fill: '#10b981' }}
              />
              <Bar dataKey="committedPoints" name="Committed" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
              <Bar dataKey="completedPoints" name="Completed" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
