'use client';

import React from 'react';
import { Target, CheckCircle2, TrendingUp, Percent } from 'lucide-react';
import { AnalyticsResponse } from '@/types';

export function KpiSummaryRow({ analytics }: { analytics: AnalyticsResponse }) {
  const totalPoints = analytics.burndown.totalPoints;
  const doneEntry = analytics.distribution.byStatus.find((s) => s.status === 'done');
  const completedPoints = doneEntry?.storyPoints ?? 0;
  const completionPct = totalPoints > 0 ? Math.round((completedPoints / totalPoints) * 100) : 0;

  const cards = [
    {
      label: 'Committed Points',
      value: `${totalPoints} pt`,
      icon: Target,
      accent: 'text-indigo-600 bg-indigo-50',
    },
    {
      label: 'Completed Points',
      value: `${completedPoints} pt`,
      icon: CheckCircle2,
      accent: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Rolling Avg Velocity',
      value: `${analytics.velocity.averageVelocity} pt`,
      icon: TrendingUp,
      accent: 'text-sky-600 bg-sky-50',
    },
    {
      label: 'Scope Completion',
      value: `${completionPct}%`,
      icon: Percent,
      accent: 'text-amber-600 bg-amber-50',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4"
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {card.label}
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{card.value}</p>
            </div>
            <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${card.accent}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
