'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Users, CalendarClock, FolderKanban, Loader2 } from 'lucide-react';
import { PermissionGate } from '@/components/guards/PermissionGate';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { apiRequest, ApiError } from '@/lib/api-client';
import { formatRoleLabel } from '@/lib/permissions';
import { useToastStore } from '@/lib/toast-store';
import { ProjectSummary } from '@/types';

export default function ProjectsOverviewPage() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const [search, setSearch] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [key, setKey] = useState('');
  const [description, setDescription] = useState('');

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => apiRequest<ProjectSummary[]>('/projects'),
  });

  const createMutation = useMutation({
    mutationFn: (payload: { title: string; key: string; description: string }) =>
      apiRequest('/projects', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setIsCreateOpen(false);
      setTitle('');
      setKey('');
      setDescription('');
      pushToast({ title: 'Project created', variant: 'success' });
    },
    onError: (err) => {
      pushToast({
        title: 'Failed to create project',
        description: err instanceof ApiError ? err.message : 'Unexpected error',
        variant: 'error',
      });
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.key.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [projects, search]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({ title, key: key.toUpperCase(), description });
  };

  return (
    <WorkspaceShell>
      <div className="mx-auto w-full max-w-7xl p-6">
        {/* Header Row */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Projects</h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Select a workspace project to open its Scrum board, backlog, or sprint analytics.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects..."
                className="w-56 rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-8 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <PermissionGate requireGlobalRole="ADMIN">
              <button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                New Project
              </button>
            </PermissionGate>
          </div>
        </div>

        {/* Project Cards Grid */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <FolderKanban className="h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">No projects found</p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              {search
                ? 'Try clearing your search filter.'
                : 'Ask a workspace Admin to create a project or invite you as a member.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((project) => {
              const daysLeft = project.activeSprint
                ? Math.max(
                    0,
                    Math.ceil(
                      (new Date(project.activeSprint.endDate).getTime() - Date.now()) / 86400000
                    )
                  )
                : null;

              return (
                <Link
                  key={project._id}
                  href={`/projects/${project._id}/board`}
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300 hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700">
                        {project.key}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        {formatRoleLabel(project.currentUserRole)}
                      </span>
                    </div>

                    <h2 className="mt-3 text-base font-semibold text-slate-900 group-hover:text-indigo-600">
                      {project.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                      {project.description || 'No project description provided.'}
                    </p>

                    {/* Active Sprint Progress */}
                    <div className="mt-4 rounded-lg bg-slate-50 p-3">
                      {project.activeSprint ? (
                        <>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-700 truncate">
                              Active: {project.activeSprint.name}
                            </span>
                            <span className="inline-flex items-center gap-1 text-slate-500 shrink-0">
                              <CalendarClock className="h-3 w-3" />
                              {daysLeft}d left
                            </span>
                          </div>
                          <div className="mt-2 flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-emerald-500 transition-all"
                                style={{ width: `${project.activeSprint.progressPercent}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-semibold text-slate-700">
                              {project.activeSprint.progressPercent}%
                            </span>
                          </div>
                        </>
                      ) : (
                        <p className="text-[11px] font-medium text-slate-400">
                          No active sprint — open Backlog to plan & start one
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Footer Avatars */}
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <div className="flex -space-x-2">
                      {project.membersPreview.map((m) => (
                        <Avatar key={m._id} name={m.name} avatar={m.avatar} size="sm" />
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                      <Users className="h-3.5 w-3.5" />
                      {project.memberCount} {project.memberCount === 1 ? 'member' : 'members'}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Project Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Create New Project"
        subtitle="Initialize a Scrum workspace with a unique 2–10 letter ticket key."
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Project Title</label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="AgileFlow Core Platform"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Project Key (2–10 uppercase letters)
            </label>
            <input
              type="text"
              required
              pattern="[A-Za-z]{2,10}"
              value={key}
              onChange={(e) => setKey(e.target.value.toUpperCase())}
              placeholder="AGF"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Core sprint engine, real-time board, and analytics service."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsCreateOpen(false)}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create Project
            </button>
          </div>
        </form>
      </Modal>
    </WorkspaceShell>
  );
}
