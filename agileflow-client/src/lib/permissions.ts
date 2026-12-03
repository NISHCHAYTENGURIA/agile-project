import { EffectiveRole, GlobalRole, ProjectRole } from '@/types';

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
  globalRole: GlobalRole | undefined | null,
  projectRole: EffectiveRole | ProjectRole | undefined | null,
  permission: Permission
): boolean {
  if (globalRole === 'ADMIN') return true;
  if (!projectRole) return false;
  return ROLE_PERMISSIONS[projectRole]?.includes(permission) ?? false;
}

export function formatRoleLabel(role: EffectiveRole | null | undefined): string {
  switch (role) {
    case 'ADMIN':
      return 'Admin';
    case 'PRODUCT_OWNER':
      return 'Product Owner';
    case 'SCRUM_MASTER':
      return 'Scrum Master';
    case 'DEVELOPER':
      return 'Developer';
    default:
      return 'Member';
  }
}
