import { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { Project } from '../models/Project';
import { getStore } from '../config/redis';
import { ProjectRole } from '../config/permissions';
import { AppError } from '../utils/errors';
import { getParam } from '../utils/params';

const RBAC_CACHE_TTL_SECONDS = 300;

function cacheKey(projectId: string, userId: string) {
  return `rbac:${projectId}:${userId}`;
}

export async function invalidateProjectRoleCache(projectId: string, userId: string): Promise<void> {
  await getStore().del(cacheKey(projectId, userId));
}

export async function getMemberProjectRole(
  projectId: string,
  userId: string
): Promise<{ exists: boolean; role: ProjectRole | null }> {
  if (!Types.ObjectId.isValid(projectId)) {
    throw new AppError(400, 'INVALID_PROJECT_ID', 'Invalid projectId format.');
  }

  const store = getStore();
  const cached = await store.get(cacheKey(projectId, userId));
  if (cached) {
    if (cached === 'NONE') {
      return { exists: true, role: null };
    }
    return { exists: true, role: cached as ProjectRole };
  }

  const project = await Project.findById(projectId).select('members').lean();
  if (!project) {
    return { exists: false, role: null };
  }

  const member = project.members.find((m) => m.userId.toString() === userId);
  const role = member ? member.role : null;

  await store.set(cacheKey(projectId, userId), role ?? 'NONE', RBAC_CACHE_TTL_SECONDS);
  return { exists: true, role };
}

export async function resolveProjectRole(req: Request, _res: Response, next: NextFunction) {
  try {
    const projectId = getParam(req, 'projectId');
    if (!projectId) {
      return next();
    }

    if (!req.authContext) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication context missing.');
    }

    const { exists, role } = await getMemberProjectRole(projectId, req.authContext.userId);
    if (!exists) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
    }

    req.authContext.projectId = projectId;
    req.authContext.projectRole = role;

    if (req.authContext.globalRole !== 'ADMIN' && !role) {
      throw new AppError(403, 'FORBIDDEN', 'You are not a member of this project.');
    }

    next();
  } catch (err) {
    next(err);
  }
}
