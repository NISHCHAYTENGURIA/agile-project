'use client';

import React, { use, useMemo, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { useQuery } from '@tanstack/react-query';
import { Loader2, Plus } from 'lucide-react';
import { PermissionGate } from '@/components/guards/PermissionGate';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { BacklogList } from '@/features/backlog/components/BacklogList';
import { CreateSprintModal } from '@/features/backlog/components/CreateSprintModal';
import { SprintAccordion } from '@/features/backlog/components/SprintAccordion';
import { useSprintPlanning } from '@/features/backlog/hooks/useSprintPlanning';
import { CompleteSprintModal } from '@/features/board/components/CompleteSprintModal';
import { CreateTaskModal } from '@/features/board/components/CreateTaskModal';
import { TaskDetailModal } from '@/features/board/components/TaskDetailModal';
import { useBoardSocketSync } from '@/features/board/hooks/useBoardSocketSync';
import { calculateNewOrderIndex } from '@/features/board/hooks/useKanbanDnd';
import { apiRequest } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';
import { hasPermission } from '@/lib/permissions';
import { ProjectDetail, Sprint, TaskItem, TaskStatus } from '@/types';

export default function BacklogPlanningPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const currentUser = useAuthStore((s) => s.user);

  const [isCreateSprintOpen, setIsCreateSprintOpen] = useState(false);
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [completingSprint, setCompletingSprint] = useState<Sprint | null>(null);

  const { data: project, isLoading: projLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => apiRequest<ProjectDetail>(`/projects/${projectId}`),
  });

  const { data: sprints = [], isLoading: sprintsLoading } = useQuery({
    queryKey: ['sprints', projectId],
    queryFn: () => apiRequest<Sprint[]>(`/projects/${projectId}/sprints`),
  });

  const { data: allTasks = [], isLoading: tasksLoading } = useQuery({
    queryKey: ['tasks', projectId, 'all'],
    queryFn: () => apiRequest<TaskItem[]>(`/projects/${projectId}/tasks`),
  });

  useBoardSocketSync(projectId);

  const {
    createSprintMutation,
    startSprintMutation,
    moveTaskPlanningMutation,
    updatePointsMutation,
  } = useSprintPlanning(projectId);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const userRole = project?.currentUserRole ?? null;
  const canPrioritize = hasPermission(currentUser?.role, userRole, 'backlog:prioritize');
  const canCreateTask = hasPermission(currentUser?.role, userRole, 'task:create');

  const openSprints = useMemo(
    () =>
      sprints
        .filter((s) => s.status !== 'completed')
        .sort((a, b) => (a.status === 'active' ? -1 : b.status === 'active' ? 1 : 0)),
    [sprints]
  );

  const plannedSprints = useMemo(
    () => sprints.filter((s) => s.status === 'planned'),
    [sprints]
  );

  const backlogTasks = useMemo(
    () =>
      allTasks
        .filter((t) => t.sprintId === null)
        .sort((a, b) => a.orderIndex - b.orderIndex),
    [allTasks]
  );

  const tasksBySprint = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const s of openSprints) {
      map.set(s._id, []);
    }
    for (const t of allTasks) {
      if (t.sprintId && map.has(t.sprintId)) {
        map.get(t.sprintId)!.push(t);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.orderIndex - b.orderIndex);
    }
    return map;
  }, [allTasks, openSprints]);

  const handleMoveToSprint = (task: TaskItem, targetSprintId: string | null) => {
    const targetList = targetSprintId
      ? (tasksBySprint.get(targetSprintId) ?? []).filter((t) => t._id !== task._id)
      : backlogTasks.filter((t) => t._id !== task._id);

    const newOrderIndex = calculateNewOrderIndex(targetList, targetList.length);
    const nextStatus: TaskStatus = targetSprintId
      ? task.status === 'backlog'
        ? 'todo'
        : task.status
      : 'backlog';

    moveTaskPlanningMutation.mutate({
      taskId: task._id,
      sprintId: targetSprintId,
      status: nextStatus,
      orderIndex: newOrderIndex,
      version: task.__v,
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    if (!canPrioritize) return;
    const { active, over } = event;
    if (!over) return;

    const activeTask = active.data.current?.task as TaskItem | undefined;
    if (!activeTask) return;

    const overId = String(over.id);
    let targetSprintId: string | null = activeTask.sprintId;

    if (overId === 'backlog') {
      targetSprintId = null;
    } else if (overId.startsWith('sprint:')) {
      targetSprintId = overId.replace('sprint:', '');
    } else {
      const overTask = over.data.current?.task as TaskItem | undefined;
      if (overTask) {
        targetSprintId = overTask.sprintId;
      }
    }

    const destinationList = (
      targetSprintId ? (tasksBySprint.get(targetSprintId) ?? []) : backlogTasks
    )
      .filter((t) => t._id !== activeTask._id)
      .sort((a, b) => a.orderIndex - b.orderIndex);

    const overTaskIdx = destinationList.findIndex((t) => t._id === over.id);
    const insertIndex = overTaskIdx === -1 ? destinationList.length : overTaskIdx;
    const newOrderIndex = calculateNewOrderIndex(destinationList, insertIndex);

    if (activeTask.sprintId === targetSprintId && activeTask.orderIndex === newOrderIndex) {
      return;
    }

    const nextStatus: TaskStatus = targetSprintId
      ? activeTask.status === 'backlog'
        ? 'todo'
        : activeTask.status
      : 'backlog';

    moveTaskPlanningMutation.mutate({
      taskId: activeTask._id,
      sprintId: targetSprintId,
      status: nextStatus,
      orderIndex: newOrderIndex,
      version: activeTask.__v,
    });
  };

  if (projLoading || sprintsLoading || tasksLoading) {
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
    >
      <div className="mx-auto w-full max-w-6xl space-y-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Backlog & Sprint Planning
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Prioritize the backlog, estimate story points, and drag issues into upcoming sprints.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {canCreateTask && (
              <button
                type="button"
                onClick={() => setIsCreateTaskOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Issue
              </button>
            )}
            <PermissionGate permission="sprint:manage" projectRole={userRole}>
              <button
                type="button"
                onClick={() => setIsCreateSprintOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Sprint
              </button>
            </PermissionGate>
          </div>
        </div>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragEnd={handleDragEnd}
        >
          <div className="space-y-5">
            {openSprints.map((sprint) => (
              <SprintAccordion
                key={sprint._id}
                sprint={sprint}
                tasks={tasksBySprint.get(sprint._id) ?? []}
                allSprints={sprints}
                userRole={userRole}
                canPrioritize={canPrioritize}
                onStartSprint={(id) => startSprintMutation.mutate(id)}
                onCompleteSprint={(s) => setCompletingSprint(s)}
                onSelectTask={setSelectedTaskId}
                onMoveToSprint={handleMoveToSprint}
                onUpdatePoints={(task, points) =>
                  updatePointsMutation.mutate({
                    taskId: task._id,
                    storyPoints: points,
                    version: task.__v,
                  })
                }
              />
            ))}

            <BacklogList
              projectId={projectId}
              tasks={backlogTasks}
              sprints={sprints}
              canPrioritize={canPrioritize}
              onSelectTask={setSelectedTaskId}
              onMoveToSprint={handleMoveToSprint}
              onUpdatePoints={(task, points) =>
                updatePointsMutation.mutate({
                  taskId: task._id,
                  storyPoints: points,
                  version: task.__v,
                })
              }
            />
          </div>
        </DndContext>
      </div>

      <CreateSprintModal
        isOpen={isCreateSprintOpen}
        onClose={() => setIsCreateSprintOpen(false)}
        isSubmitting={createSprintMutation.isPending}
        onCreate={async (payload) => {
          await createSprintMutation.mutateAsync(payload);
        }}
      />

      <CreateTaskModal
        isOpen={isCreateTaskOpen}
        onClose={() => setIsCreateTaskOpen(false)}
        projectId={projectId}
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

      {completingSprint && (
        <CompleteSprintModal
          isOpen={Boolean(completingSprint)}
          onClose={() => setCompletingSprint(null)}
          projectId={projectId}
          sprint={completingSprint}
          plannedSprints={plannedSprints}
        />
      )}
    </WorkspaceShell>
  );
}
