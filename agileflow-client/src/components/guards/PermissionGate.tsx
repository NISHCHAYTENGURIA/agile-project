'use client';

import React from 'react';
import { useAuthStore } from '@/lib/auth-store';
import { hasPermission, Permission } from '@/lib/permissions';
import { EffectiveRole, GlobalRole } from '@/types';

interface PermissionGateProps {
  permission?: Permission;
  requireGlobalRole?: GlobalRole;
  projectRole?: EffectiveRole | null;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function PermissionGate({
  permission,
  requireGlobalRole,
  projectRole,
  fallback = null,
  children,
}: PermissionGateProps) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <>{fallback}</>;

  if (requireGlobalRole && user.role !== requireGlobalRole) {
    return <>{fallback}</>;
  }

  if (permission && !hasPermission(user.role, projectRole, permission)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
