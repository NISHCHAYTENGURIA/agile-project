import { Types } from 'mongoose';
import { User } from '../../models/User';
import { Project } from '../../models/Project';
import { Task } from '../../models/Task';
import { revokeAllUserTokens } from '../auth/auth.service';
import { invalidateProjectRoleCache } from '../../middleware/resolveProjectRole';
import { AppError } from '../../utils/errors';

export async function listWorkspaceUsers(search?: string) {
  const filter: Record<string, unknown> = { isActive: true };
  if (search && search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  return User.find(filter)
    .select('_id name email role isActive avatar assignedProjects createdAt')
    .sort({ name: 1 })
    .lean();
}

export async function listAllWorkspaceUsersForAdmin() {
  return User.find()
    .select('_id name email role isActive avatar assignedProjects createdAt')
    .sort({ createdAt: 1 })
    .lean();
}

export async function deactivateUser(
  targetUserId: string,
  actorUserId: string,
  successorOwnerId?: string
) {
  if (!Types.ObjectId.isValid(targetUserId)) {
    throw new AppError(400, 'INVALID_USER_ID', 'Invalid userId format.');
  }
  if (targetUserId === actorUserId) {
    throw new AppError(400, 'CANNOT_DEACTIVATE_SELF', 'You cannot deactivate your own admin account.');
  }

  const user = await User.findById(targetUserId);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }
  if (!user.isActive) {
    throw new AppError(400, 'USER_ALREADY_DEACTIVATED', 'User is already deactivated.');
  }

  // Check if user owns any projects
  const ownedProjects = await Project.find({ ownerId: user._id }).select('_id title key').lean();
  if (ownedProjects.length > 0) {
    if (!successorOwnerId || !Types.ObjectId.isValid(successorOwnerId)) {
      throw new AppError(
        400,
        'OWNERSHIP_TRANSFER_REQUIRED',
        'User owns one or more projects. Provide a valid successorOwnerId before deactivation.',
        ownedProjects
      );
    }

    const successor = await User.findById(successorOwnerId).select('_id isActive').lean();
    if (!successor || !successor.isActive || successor._id.toString() === targetUserId) {
      throw new AppError(400, 'INVALID_SUCCESSOR_OWNER', 'Successor owner must be a different active user.');
    }

    await Project.updateMany({ ownerId: user._id }, { $set: { ownerId: successor._id } });
  }

  // 1. Deactivate user (never hard-delete) and revoke refresh tokens
  user.isActive = false;
  await user.save();
  await revokeAllUserTokens(targetUserId);

  // 2. Pull user from all Project.members and invalidate RBAC cache
  const memberProjects = await Project.find({ 'members.userId': user._id }).select('_id').lean();
  await Project.updateMany(
    { 'members.userId': user._id },
    { $pull: { members: { userId: user._id } } }
  );
  for (const p of memberProjects) {
    await invalidateProjectRoleCache(p._id.toString(), targetUserId);
  }

  // 3. Unassign incomplete tasks (status !== 'done'), preserving 'done' tasks for historical velocity
  const unassignedResult = await Task.updateMany(
    { assigneeId: user._id, status: { $ne: 'done' } },
    { $set: { assigneeId: null } }
  );

  return {
    userId: user._id.toString(),
    isActive: false,
    unassignedActiveTasksCount: unassignedResult.modifiedCount,
    transferredProjectsCount: ownedProjects.length,
  };
}
