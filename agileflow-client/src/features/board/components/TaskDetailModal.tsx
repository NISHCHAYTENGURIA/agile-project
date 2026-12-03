'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Loader2, Trash2 } from 'lucide-react';
import { PermissionGate } from '@/components/guards/PermissionGate';
import { Avatar } from '@/components/ui/Avatar';
import { IssueTypeIcon } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { apiRequest, ApiError } from '@/lib/api-client';
import { useToastStore } from '@/lib/toast-store';
import {
  ActivityLogEntry,
  EffectiveRole,
  ProjectMember,
  Sprint,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TaskType,
} from '@/types';
import { useBoardStore } from '../store/boardStore';

interface TaskDetailModalProps {
  projectId: string;
  taskId: string | null;
  members: ProjectMember[];
  sprints?: Sprint[];
  userRole: EffectiveRole | null;
  onClose: () => void;
}

export function TaskDetailModal({
  projectId,
  taskId,
  members,
  sprints = [],
  userRole,
  onClose,
}: TaskDetailModalProps) {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const upsertTask = useBoardStore((s) => s.upsertTask);
  const removeTask = useBoardStore((s) => s.removeTask);

  const { data: task, isLoading } = useQuery({
    queryKey: ['task', projectId, taskId],
    queryFn: () => apiRequest<TaskItem>(`/projects/${projectId}/tasks/${taskId}`),
    enabled: Boolean(taskId),
  });

  const { data: activity = [] } = useQuery({
    queryKey: ['activity', projectId, taskId],
    queryFn: () =>
      apiRequest<ActivityLogEntry[]>(`/projects/${projectId}/activity?taskId=${taskId}&limit=20`),
    enabled: Boolean(taskId),
  });

  const [draftTitle, setDraftTitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftType, setDraftType] = useState<TaskType>('task');
  const [draftStatus, setDraftStatus] = useState<TaskStatus>('todo');
  const [draftPriority, setDraftPriority] = useState<TaskPriority>('medium');
  const [draftPoints, setDraftPoints] = useState(0);
  const [draftAssigneeId, setDraftAssigneeId] = useState('');
  const [draftSprintId, setDraftSprintId] = useState('');
  const [draftDueDate, setDraftDueDate] = useState('');

  useEffect(() => {
    if (task) {
      setDraftTitle(task.title);
      setDraftDescription(task.description);
      setDraftType(task.type);
      setDraftStatus(task.status);
      setDraftPriority(task.priority);
      setDraftPoints(task.storyPoints);
      setDraftAssigneeId(task.assigneeId ?? '');
      setDraftSprintId(task.sprintId ?? '');
      setDraftDueDate(task.dueDate ? task.dueDate.slice(0, 10) : '');
    }
  }, [task]);

  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<TaskItem>(`/projects/${projectId}/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: (updated) => {
      upsertTask(updated);
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      queryClient.invalidateQueries({ queryKey: ['task', projectId, taskId] });
      queryClient.invalidateQueries({ queryKey: ['activity', projectId, taskId] });
      queryClient.invalidateQueries({ queryKey: ['analytics', projectId] });
      pushToast({ title: `Updated ${updated.issueKey}`, variant: 'success' });
      onClose();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        queryClient.invalidateQueries({ queryKey: ['task', projectId, taskId] });
        pushToast({
          title: 'Version conflict',
          description: 'Task was modified by someone else. Refreshed latest version.',
          variant: 'warning',
        });
        return;
      }
      pushToast({
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Unexpected error',
        variant: 'error',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ deletedTaskId: string }>(`/projects/${projectId}/tasks/${taskId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      if (taskId) removeTask(taskId);
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      queryClient.invalidateQueries({ queryKey: ['analytics', projectId] });
      pushToast({ title: 'Issue deleted', variant: 'info' });
      onClose();
    },
    onError: (err) => {
      pushToast({
        title: 'Delete failed',
        description: err instanceof ApiError ? err.message : 'Unexpected error',
        variant: 'error',
      });
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    updateMutation.mutate({
      title: draftTitle,
      description: draftDescription,
      type: draftType,
      status: draftStatus,
      priority: draftPriority,
      storyPoints: Number(draftPoints) || 0,
      assigneeId: draftAssigneeId || null,
      sprintId: draftSprintId || null,
      dueDate: draftDueDate ? new Date(draftDueDate).toISOString() : null,
      version: task.__v,
    });
  };

  return (
    <Modal
      isOpen={Boolean(taskId)}
      onClose={onClose}
      title={task ? `${task.issueKey} — Issue Details` : 'Loading Issue...'}
      maxWidthClass="max-w-2xl"
    >
      {isLoading || !task ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      ) : (
        <div className="space-y-6">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <IssueTypeIcon type={draftType} />
              <span className="font-mono font-semibold text-slate-700">{task.issueKey}</span>
              <span>·</span>
              <span>Reporter: {task.reporter?.name ?? 'Unknown'}</span>
              <span>·</span>
              <span>Rev v{task.__v}</span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Title</label>
              <input
                type="text"
                required
                minLength={3}
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
              <textarea
                rows={4}
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                <select
                  value={draftStatus}
                  disabled={userRole === 'PRODUCT_OWNER'}
                  onChange={(e) => setDraftStatus(e.target.value as TaskStatus)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-medium outline-none focus:border-indigo-500 disabled:bg-slate-100"
                >
                  <option value="backlog">Backlog</option>
                  <option value="todo">To Do</option>
                  <option value="in-progress">In Progress</option>
                  <option value="review">In Review</option>
                  <option value="done">Done</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Priority</label>
                <select
                  value={draftPriority}
                  onChange={(e) => setDraftPriority(e.target.value as TaskPriority)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-medium outline-none focus:border-indigo-500"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Type</label>
                <select
                  value={draftType}
                  onChange={(e) => setDraftType(e.target.value as TaskType)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-medium outline-none focus:border-indigo-500"
                >
                  <option value="story">Story</option>
                  <option value="task">Task</option>
                  <option value="bug">Bug</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Story Points</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={draftPoints}
                  onChange={(e) => setDraftPoints(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Assignee</label>
                <select
                  value={draftAssigneeId}
                  onChange={(e) => setDraftAssigneeId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-medium outline-none focus:border-indigo-500"
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.userId._id} value={m.userId._id}>
                      {m.userId.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Due Date</label>
                <input
                  type="date"
                  value={draftDueDate}
                  onChange={(e) => setDraftDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {sprints.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Sprint</label>
                <select
                  value={draftSprintId}
                  disabled={userRole === 'DEVELOPER'}
                  onChange={(e) => setDraftSprintId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-medium outline-none focus:border-indigo-500 disabled:bg-slate-100"
                >
                  <option value="">Product Backlog</option>
                  {sprints
                    .filter((s) => s.status !== 'completed' || s._id === task.sprintId)
                    .map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name} ({s.status})
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-200 pt-3">
              <PermissionGate permission="task:delete" projectRole={userRole}>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate()}
                  disabled={deleteMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Issue
                </button>
              </PermissionGate>

              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {updateMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </div>
          </form>

          {/* Activity Audit Trail */}
          <div className="border-t border-slate-200 pt-4">
            <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Clock className="h-3.5 w-3.5" />
              Audit History
            </h3>
            {activity.length === 0 ? (
              <p className="text-xs text-slate-400">No recorded activity yet.</p>
            ) : (
              <div className="max-h-44 space-y-2.5 overflow-y-auto pr-1">
                {activity.map((log) => (
                  <div key={log._id} className="flex items-start gap-2.5 text-xs">
                    <Avatar name={log.userId?.name} avatar={log.userId?.avatar} size="xs" />
                    <div className="min-w-0 flex-1">
                      <p className="text-slate-700">
                        <span className="font-semibold">{log.userId?.name}</span>{' '}
                        <span className="font-mono text-[11px] text-indigo-600">{log.action}</span>
                        {log.metadata?.from !== undefined && log.metadata?.to !== undefined && (
                          <span className="text-slate-500">
                            {' '}
                            ({String(log.metadata.from)} → {String(log.metadata.to)})
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(log.timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
