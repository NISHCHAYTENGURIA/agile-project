'use client';

import React, { useState } from 'react';
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BurndownPoint } from '@/types';

interface BurndownChartProps {
  data: BurndownPoint[];
  totalPoints: number;
  sprintName: string;
}

export function BurndownChart({ data, totalPoints, sprintName }: BurndownChartProps) {
  const [showIdealLine, setShowIdealLine] = useState(true);

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Sprint Burndown</h2>
          <p className="text-xs text-slate-500">
            {sprintName} · {totalPoints} total story points
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600">
          <input
            type="checkbox"
            checked={showIdealLine}
            onChange={(e) => setShowIdealLine(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          Show Ideal Guideline
        </label>
      </div>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center text-xs text-slate-400">
          No sprint timeline data available yet.
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 5, right: 16, left: -12, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickFormatter={(val: string) => val.slice(5)}
              />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  borderRadius: '8px',
                  borderColor: '#e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {showIdealLine && (
                <Line
                  type="monotone"
                  dataKey="idealRemaining"
                  name="Ideal Remaining"
                  stroke="#94a3b8"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                />
              )}
              <Line
                type="monotone"
                dataKey="actualRemaining"
                name="Actual Remaining"
                stroke="#4f46e5"
                strokeWidth={2.5}
                connectNulls={false}
                dot={{ r: 3, fill: '#4f46e5' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
