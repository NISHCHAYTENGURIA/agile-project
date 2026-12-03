export type GlobalRole = 'ADMIN' | 'MEMBER';
export type ProjectRole = 'PRODUCT_OWNER' | 'SCRUM_MASTER' | 'DEVELOPER';
export type EffectiveRole = 'ADMIN' | ProjectRole;

export type Permission =
  | 'project:create'
  | 'project:manage_members'
  | 'sprint:manage'
  | 'backlog:prioritize'
  | 'task:create'
  | 'task:update'
  | 'task:move'
  | 'task:delete'
  | 'analytics:view'
  | 'user:deactivate';

export const ROLE_PERMISSIONS: Record<EffectiveRole, Permission[]> = {
  ADMIN: [
    'project:create',
    'project:manage_members',
    'sprint:manage',
    'backlog:prioritize',
    'task:create',
    'task:update',
    'task:move',
    'task:delete',
    'analytics:view',
    'user:deactivate',
  ],
  PRODUCT_OWNER: [
    'project:manage_members',
    'backlog:prioritize',
    'task:create',
    'task:update',
    'task:delete',
    'analytics:view',
  ],
  SCRUM_MASTER: [
    'sprint:manage',
    'backlog:prioritize',
    'task:create',
    'task:update',
    'task:move',
    'analytics:view',
  ],
  DEVELOPER: [
    'task:create',
    'task:update',
    'task:move',
    'analytics:view',
  ],
};

export function hasPermission(
  globalRole: GlobalRole,
  projectRole: ProjectRole | null | undefined,
  permission: Permission
): boolean {
  if (globalRole === 'ADMIN') return true;
  if (!projectRole) return false;
  return ROLE_PERMISSIONS[projectRole]?.includes(permission) ?? false;
}
