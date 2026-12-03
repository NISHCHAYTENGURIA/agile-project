'use client';

import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { apiRequest, ApiError } from '@/lib/api-client';
import { useToastStore } from '@/lib/toast-store';
import { Sprint } from '@/types';

interface CompleteSprintModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  sprint: Sprint;
  plannedSprints: Sprint[];
}

export function CompleteSprintModal({
  isOpen,
  onClose,
  projectId,
  sprint,
  plannedSprints,
}: CompleteSprintModalProps) {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const [rolloverTarget, setRolloverTarget] = useState<'BACKLOG' | 'NEXT_SPRINT'>('BACKLOG');
  const [targetSprintId, setTargetSprintId] = useState(plannedSprints[0]?._id ?? '');

  const completeMutation = useMutation({
    mutationFn: () =>
      apiRequest<{
        summary: {
          completedTasksCount: number;
          completedStoryPoints: number;
          rolledOverTasksCount: number;
          rolledOverStoryPoints: number;
        };
      }>(`/projects/${projectId}/sprints/${sprint._id}/complete`, {
        method: 'POST',
        body: JSON.stringify({
          rolloverTarget,
          targetSprintId: rolloverTarget === 'NEXT_SPRINT' ? targetSprintId : null,
        }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      queryClient.invalidateQueries({ queryKey: ['analytics', projectId] });
      pushToast({
        title: `Completed ${sprint.name}`,
        description: `${res.summary.completedStoryPoints} pts done · ${res.summary.rolledOverTasksCount} unfinished tasks rolled over.`,
        variant: 'success',
      });
      onClose();
    },
    onError: (err) => {
      pushToast({
        title: 'Failed to complete sprint',
        description: err instanceof ApiError ? err.message : 'Unexpected error',
        variant: 'error',
      });
    },
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Complete ${sprint.name}`}
      subtitle="Completed tasks stay locked for velocity metrics; unfinished tasks roll over."
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Move unfinished tasks to:
          </label>
          <select
            value={rolloverTarget}
            onChange={(e) => setRolloverTarget(e.target.value as 'BACKLOG' | 'NEXT_SPRINT')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium outline-none focus:border-indigo-500"
          >
            <option value="BACKLOG">Product Backlog</option>
            {plannedSprints.length > 0 && (
              <option value="NEXT_SPRINT">Next Planned Sprint</option>
            )}
          </select>
        </div>

        {rolloverTarget === 'NEXT_SPRINT' && (
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Select Target Sprint
            </label>
            <select
              value={targetSprintId}
              onChange={(e) => setTargetSprintId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium outline-none focus:border-indigo-500"
            >
              {plannedSprints.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => completeMutation.mutate()}
            disabled={completeMutation.isPending || (rolloverTarget === 'NEXT_SPRINT' && !targetSprintId)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {completeMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Complete Sprint
          </button>
        </div>
      </div>
    </Modal>
  );
}
