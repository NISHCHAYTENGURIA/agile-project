'use client';

import React, { use, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, UserPlus, Trash2, ShieldAlert } from 'lucide-react';
import { PermissionGate } from '@/components/guards/PermissionGate';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { Avatar } from '@/components/ui/Avatar';
import { apiRequest, ApiError } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';
import { formatRoleLabel, hasPermission } from '@/lib/permissions';
import { useToastStore } from '@/lib/toast-store';
import { ProjectDetail, ProjectRole, User } from '@/types';

export default function ProjectSettingsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.pushToast);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<ProjectRole>('DEVELOPER');

  const { data: project, isLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => apiRequest<ProjectDetail>(`/projects/${projectId}`),
  });

  const { data: workspaceUsers = [] } = useQuery({
    queryKey: ['workspace-users'],
    queryFn: () => apiRequest<User[]>('/users'),
    enabled: currentUser?.role === 'ADMIN',
  });

  const addMemberMutation = useMutation({
    mutationFn: (payload: { email: string; role: ProjectRole }) =>
      apiRequest(`/projects/${projectId}/members`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      setInviteEmail('');
      pushToast({ title: 'Member added to project', variant: 'success' });
    },
    onError: (err) => {
      pushToast({
        title: 'Cannot add member',
        description: err instanceof ApiError ? err.message : 'Unexpected error',
        variant: 'error',
      });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: (payload: { userId: string; role: ProjectRole }) =>
      apiRequest(`/projects/${projectId}/members/${payload.userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: payload.role }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      pushToast({ title: 'Project role updated', variant: 'success' });
    },
    onError: (err) => {
      pushToast({
        title: 'Cannot update role',
        description: err instanceof ApiError ? err.message : 'Unexpected error',
        variant: 'error',
      });
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: (userId: string) =>
      apiRequest(`/projects/${projectId}/members/${userId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      pushToast({ title: 'Member removed', variant: 'info' });
    },
    onError: (err) => {
      pushToast({
        title: 'Cannot remove member',
        description: err instanceof ApiError ? err.message : 'Unexpected error',
        variant: 'error',
      });
    },
  });

  const deactivateUserMutation = useMutation({
    mutationFn: (userId: string) =>
      apiRequest(`/users/${userId}/deactivate`, {
        method: 'PATCH',
        body: JSON.stringify({}),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace-users'] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      pushToast({
        title: 'User deactivated',
        description: 'Incomplete tasks unassigned; completed history preserved.',
        variant: 'info',
      });
    },
    onError: (err) => {
      pushToast({
        title: 'Cannot deactivate user',
        description: err instanceof ApiError ? err.message : 'Unexpected error',
        variant: 'error',
      });
    },
  });

  const userRole = project?.currentUserRole ?? null;
  const canManageMembers = hasPermission(currentUser?.role, userRole, 'project:manage_members');

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    addMemberMutation.mutate({ email: inviteEmail.trim(), role: inviteRole });
  };

  if (isLoading || !project) {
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
      projectKey={project.key}
      projectTitle={project.title}
      projectRole={userRole}
    >
      <div className="mx-auto w-full max-w-4xl space-y-6 p-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Project Settings & Team Roles
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Manage project membership and assign Scrum roles ({project.key}).
          </p>
        </div>

        {/* Invite Member Form (Admin / Product Owner only) */}
        <PermissionGate permission="project:manage_members" projectRole={userRole}>
          <form
            onSubmit={handleInvite}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-sm font-bold text-slate-900">Invite Workspace Member</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Add an existing registered user by their work email and assign a project role.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@agileflow.io"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as ProjectRole)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium outline-none focus:border-indigo-500"
              >
                <option value="DEVELOPER">Developer</option>
                <option value="SCRUM_MASTER">Scrum Master</option>
                <option value="PRODUCT_OWNER">Product Owner</option>
              </select>
              <button
                type="submit"
                disabled={addMemberMutation.isPending}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add Member
              </button>
            </div>
          </form>
        </PermissionGate>

        {/* Project Members List */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
            <h2 className="text-sm font-bold text-slate-900">
              Project Members ({project.members.length})
            </h2>
          </div>

          <div className="divide-y divide-slate-100">
            {project.members.map((member) => {
              const isOwner = member.userId._id === project.ownerId;
              return (
                <div
                  key={member.userId._id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="flex items-center gap-3">
                    <Avatar
                      name={member.userId.name}
                      avatar={member.userId.avatar}
                      size="md"
                    />
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        {member.userId.name}
                        {isOwner && (
                          <span className="ml-2 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                            Owner
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500">{member.userId.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    {canManageMembers ? (
                      <select
                        value={member.role}
                        onChange={(e) =>
                          updateRoleMutation.mutate({
                            userId: member.userId._id,
                            role: e.target.value as ProjectRole,
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
                      >
                        <option value="PRODUCT_OWNER">Product Owner</option>
                        <option value="SCRUM_MASTER">Scrum Master</option>
                        <option value="DEVELOPER">Developer</option>
                      </select>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                        {formatRoleLabel(member.role)}
                      </span>
                    )}

                    {canManageMembers && !isOwner && (
                      <button
                        type="button"
                        onClick={() => removeMemberMutation.mutate(member.userId._id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Remove from project"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Workspace User Administration (Admin only) */}
        <PermissionGate requireGlobalRole="ADMIN">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                Workspace User Administration
              </h2>
              <p className="text-[11px] text-slate-500">
                Deactivating a user preserves historical completed tasks and audit logs while unassigning active work.
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {workspaceUsers.map((u) => (
                <div key={u._id} className="flex items-center justify-between px-5 py-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={u.name} avatar={u.avatar} size="sm" />
                    <div>
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {u.email} · {u.role}
                      </p>
                    </div>
                  </div>

                  {u._id !== currentUser?._id && u.isActive !== false && (
                    <button
                      type="button"
                      onClick={() => deactivateUserMutation.mutate(u._id)}
                      className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      Deactivate
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </PermissionGate>
      </div>
    </WorkspaceShell>
  );
}
