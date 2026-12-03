'use client';

import React, { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Info, Loader2, WifiOff, ArrowRight } from 'lucide-react';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { ActivityFeedDrawer } from '@/features/board/components/ActivityFeedDrawer';
import { BoardFilterBar } from '@/features/board/components/BoardFilterBar';
import { CreateTaskModal } from '@/features/board/components/CreateTaskModal';
import { KanbanBoard } from '@/features/board/components/KanbanBoard';
import { SprintHeader } from '@/features/board/components/SprintHeader';
import { TaskDetailModal } from '@/features/board/components/TaskDetailModal';
import { useBoardSocketSync } from '@/features/board/hooks/useBoardSocketSync';
import { useBoardStore } from '@/features/board/store/boardStore';
import { apiRequest } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';
import { hasPermission } from '@/lib/permissions';
import { ProjectDetail, Sprint, TaskItem, TaskPriority } from '@/types';

export default function ActiveBoardPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const currentUser = useAuthStore((s) => s.user);
  const setTasks = useBoardStore((s) => s.setTasks);
  const onlineUserIds = useBoardStore((s) => s.onlineUserIds);
  const isOnline = useBoardStore((s) => s.isOnline);

  const [search, setSearch] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isActivityOpen, setIsActivityOpen] = useState(false);

  const { data: project, isLoading: projLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => apiRequest<ProjectDetail>(`/projects/${projectId}`),
  });

  const { data: sprints = [], isLoading: sprintsLoading } = useQuery({
    queryKey: ['sprints', projectId],
    queryFn: () => apiRequest<Sprint[]>(`/projects/${projectId}/sprints`),
  });

  const activeSprint = useMemo(
    () => sprints.find((s) => s.status === 'active') ?? null,
    [sprints]
  );
  const plannedSprints = useMemo(
    () => sprints.filter((s) => s.status === 'planned'),
    [sprints]
  );

  const { data: sprintTasks = [], isLoading: tasksLoading } = useQuery({
    queryKey: ['tasks', projectId, activeSprint?._id ?? 'none'],
    queryFn: () =>
      apiRequest<TaskItem[]>(`/projects/${projectId}/tasks?sprintId=${activeSprint!._id}`),
    enabled: Boolean(activeSprint?._id),
  });

  useEffect(() => {
    if (activeSprint) {
      setTasks(sprintTasks);
    } else {
      setTasks([]);
    }
  }, [activeSprint, sprintTasks, setTasks]);

  useBoardSocketSync(projectId, activeSprint?._id ?? null);

  const userRole = project?.currentUserRole ?? null;
  const canMoveBoard =
    isOnline && hasPermission(currentUser?.role, userRole, 'task:move');
  const canCreateTask = hasPermission(currentUser?.role, userRole, 'task:create');

  if (projLoading || sprintsLoading) {
    return (
      <WorkspaceShell projectId={projectId}>
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell
      projectId={projectId}
      projectKey={project?.key}
      projectTitle={project?.title}
      projectRole={userRole}
      isOnline={isOnline}
    >
      <div className="flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden">
        <SprintHeader
          projectId={projectId}
          sprint={activeSprint}
          plannedSprints={plannedSprints}
          members={project?.members ?? []}
          onlineUserIds={onlineUserIds}
          userRole={userRole}
          onOpenActivity={() => setIsActivityOpen(true)}
        />

        {!isOnline && (
          <div className="flex items-center gap-2 border-b border-rose-200 bg-rose-50 px-6 py-2 text-xs font-medium text-rose-700">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            You are offline. Board is read-only until connection resumes.
          </div>
        )}

        {isOnline && userRole === 'PRODUCT_OWNER' && currentUser?.role !== 'ADMIN' && (
          <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-6 py-2 text-xs font-medium text-amber-800">
            <Info className="h-3.5 w-3.5 shrink-0" />
            Read-only board view: Product Owners prioritize the backlog; Developers and Scrum Masters move sprint tasks.
          </div>
        )}

        {activeSprint ? (
          <>
            <BoardFilterBar
              search={search}
              onSearchChange={setSearch}
              onlyMine={onlyMine}
              onOnlyMineToggle={() => setOnlyMine((v) => !v)}
              assigneeFilter={assigneeFilter}
              onAssigneeFilterChange={setAssigneeFilter}
              priorityFilter={priorityFilter}
              onPriorityFilterChange={setPriorityFilter}
              members={project?.members ?? []}
              onCreateTask={() => setIsCreateOpen(true)}
              canCreateTask={canCreateTask}
            />

            {tasksLoading ? (
              <div className="flex flex-1 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              </div>
            ) : (
              <KanbanBoard
                projectId={projectId}
                canDrag={canMoveBoard}
                searchFilter={search}
                assigneeFilter={assigneeFilter}
                priorityFilter={priorityFilter}
                onlyMineUserId={onlyMine ? currentUser?._id : null}
                onSelectTask={setSelectedTaskId}
              />
            )}
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center bg-slate-100/60 p-8 text-center">
            <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
              <h2 className="text-base font-bold text-slate-900">No Active Sprint</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                There is currently no active sprint on this project. Head over to Backlog & Sprints
                to plan issues and start a sprint.
              </p>
              <Link
                href={`/projects/${projectId}/backlog`}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Go to Backlog & Sprints
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>

      <CreateTaskModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        projectId={projectId}
        defaultSprintId={activeSprint?._id ?? null}
        sprints={sprints}
        members={project?.members ?? []}
      />

      <TaskDetailModal
        projectId={projectId}
        taskId={selectedTaskId}
        members={project?.members ?? []}
        sprints={sprints}
        userRole={userRole}
        onClose={() => setSelectedTaskId(null)}
      />

      <ActivityFeedDrawer
        projectId={projectId}
        isOpen={isActivityOpen}
        onClose={() => setIsActivityOpen(false)}
      />
    </WorkspaceShell>
  );
}
