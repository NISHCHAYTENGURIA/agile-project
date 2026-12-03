import { Types } from 'mongoose';
import { GlobalRole, ProjectRole } from '../../config/permissions';
import { invalidateProjectRoleCache } from '../../middleware/resolveProjectRole';
import { Project } from '../../models/Project';
import { Sprint } from '../../models/Sprint';
import { Task } from '../../models/Task';
import { User } from '../../models/User';
import { emitToProject } from '../../sockets/socketServer';
import { AppError } from '../../utils/errors';
import { recordActivity } from '../activity/activity.service';

export async function createProject(
  ownerId: string,
  input: { title: string; key: string; description?: string }
) {
  const existing = await Project.findOne({ key: input.key.toUpperCase() }).lean();
  if (existing) {
    throw new AppError(409, 'PROJECT_KEY_TAKEN', `Project key '${input.key.toUpperCase()}' is already in use.`);
  }

  const ownerObjectId = new Types.ObjectId(ownerId);
  const project = await Project.create({
    title: input.title,
    key: input.key.toUpperCase(),
    description: input.description ?? '',
    ownerId: ownerObjectId,
    members: [
      {
        userId: ownerObjectId,
        role: 'PRODUCT_OWNER',
        joinedAt: new Date(),
      },
    ],
    issueCounter: 0,
  });

  await User.updateOne({ _id: ownerObjectId }, { $addToSet: { assignedProjects: project._id } });
  await invalidateProjectRoleCache(project._id.toString(), ownerId);

  return project.toObject();
}

export async function listProjectsForUser(userId: string, globalRole: GlobalRole) {
  const filter = globalRole === 'ADMIN' ? {} : { 'members.userId': new Types.ObjectId(userId) };

  const projects = await Project.find(filter)
    .sort({ createdAt: -1 })
    .populate('members.userId', 'name email avatar')
    .lean();

  if (projects.length === 0) return [];

  const projectIds = projects.map((p) => p._id);
  const activeSprints = await Sprint.find({
    projectId: { $in: projectIds },
    status: 'active',
  }).lean();

  const activeSprintMap = new Map(activeSprints.map((s) => [s.projectId.toString(), s]));

  // Aggregate progress for active sprints
  const activeSprintIds = activeSprints.map((s) => s._id);
  const sprintStats =
    activeSprintIds.length > 0
      ? await Task.aggregate<{
          _id: Types.ObjectId;
          totalPoints: number;
          completedPoints: number;
          totalTasks: number;
          completedTasks: number;
        }>([
          { $match: { sprintId: { $in: activeSprintIds } } },
          {
            $group: {
              _id: '$sprintId',
              totalPoints: { $sum: '$storyPoints' },
              completedPoints: {
                $sum: { $cond: [{ $eq: ['$status', 'done'] }, '$storyPoints', 0] },
              },
              totalTasks: { $sum: 1 },
              completedTasks: {
                $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] },
              },
            },
          },
        ])
      : [];

  const statsMap = new Map(sprintStats.map((s) => [s._id.toString(), s]));

  return projects.map((p) => {
    const memberEntry = p.members.find((m) => {
      const uid = typeof m.userId === 'object' && m.userId !== null && '_id' in m.userId
        ? (m.userId as { _id: Types.ObjectId })._id.toString()
        : String(m.userId);
      return uid === userId;
    });

    const activeSprint = activeSprintMap.get(p._id.toString()) ?? null;
    const stats = activeSprint ? statsMap.get(activeSprint._id.toString()) : null;
    const progressPercent = stats
      ? stats.totalPoints > 0
        ? Math.round((stats.completedPoints / stats.totalPoints) * 100)
        : stats.totalTasks > 0
          ? Math.round((stats.completedTasks / stats.totalTasks) * 100)
          : 0
      : 0;

    return {
      _id: p._id.toString(),
      title: p.title,
      key: p.key,
      description: p.description,
      ownerId: p.ownerId.toString(),
      memberCount: p.members.length,
      currentUserRole: globalRole === 'ADMIN' ? memberEntry?.role ?? 'ADMIN' : memberEntry?.role ?? null,
      activeSprint: activeSprint
        ? {
            _id: activeSprint._id.toString(),
            name: activeSprint.name,
            startDate: activeSprint.startDate,
            endDate: activeSprint.endDate,
            status: activeSprint.status,
            progressPercent,
          }
        : null,
      membersPreview: p.members.slice(0, 4).map((m) => {
        const u = m.userId as unknown as {
          _id: Types.ObjectId;
          name: string;
          email: string;
          avatar: string | null;
        };
        return {
          _id: u._id?.toString() ?? String(m.userId),
          name: u.name ?? 'Member',
          avatar: u.avatar ?? null,
          role: m.role,
        };
      }),
      createdAt: p.createdAt,
    };
  });
}

export async function getProjectById(projectId: string, userId: string, globalRole: GlobalRole) {
  const project = await Project.findById(projectId)
    .populate('members.userId', 'name email avatar role isActive')
    .lean();

  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
  }

  const memberEntry = project.members.find((m) => {
    const u = m.userId as unknown as { _id: Types.ObjectId };
    return (u?._id?.toString() ?? String(m.userId)) === userId;
  });

  return {
    ...project,
    _id: project._id.toString(),
    ownerId: project.ownerId.toString(),
    currentUserRole: globalRole === 'ADMIN' ? memberEntry?.role ?? 'ADMIN' : memberEntry?.role ?? null,
    members: project.members.map((m) => ({
      userId: m.userId,
      role: m.role,
      joinedAt: m.joinedAt,
    })),
  };
}

export async function addProjectMember(
  projectId: string,
  actorId: string,
  input: { email: string; role: ProjectRole }
) {
  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
  }

  const targetUser = await User.findOne({ email: input.email.toLowerCase(), isActive: true });
  if (!targetUser) {
    throw new AppError(404, 'USER_NOT_FOUND', `No active user found with email '${input.email}'.`);
  }

  const alreadyMember = project.members.some(
    (m) => m.userId.toString() === targetUser._id.toString()
  );
  if (alreadyMember) {
    throw new AppError(409, 'MEMBER_ALREADY_EXISTS', 'User is already a member of this project.');
  }

  const joinedAt = new Date();
  project.members.push({
    userId: targetUser._id,
    role: input.role,
    joinedAt,
  });
  await project.save();

  await User.updateOne({ _id: targetUser._id }, { $addToSet: { assignedProjects: project._id } });
  await invalidateProjectRoleCache(projectId, targetUser._id.toString());

  const payload = {
    projectId: project._id.toString(),
    member: {
      userId: {
        _id: targetUser._id.toString(),
        name: targetUser.name,
        email: targetUser.email,
        avatar: targetUser.avatar,
      },
      role: input.role,
      joinedAt,
    },
  };

  await recordActivity({
    projectId: project._id,
    userId: actorId,
    action: 'MEMBER_ADDED',
    metadata: {
      targetUserId: targetUser._id.toString(),
      targetUserName: targetUser.name,
      role: input.role,
    },
  });

  emitToProject(projectId, 'project:member_added', payload);
  return payload;
}

export async function updateMemberRole(
  projectId: string,
  targetUserId: string,
  role: ProjectRole
) {
  if (!Types.ObjectId.isValid(targetUserId)) {
    throw new AppError(400, 'INVALID_USER_ID', 'Invalid userId format.');
  }

  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
  }

  const member = project.members.find((m) => m.userId.toString() === targetUserId);
  if (!member) {
    throw new AppError(404, 'MEMBER_NOT_FOUND', 'User is not a member of this project.');
  }

  member.role = role;
  await project.save();
  await invalidateProjectRoleCache(projectId, targetUserId);

  return {
    projectId,
    userId: targetUserId,
    role,
  };
}

export async function removeProjectMember(projectId: string, targetUserId: string) {
  if (!Types.ObjectId.isValid(targetUserId)) {
    throw new AppError(400, 'INVALID_USER_ID', 'Invalid userId format.');
  }

  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
  }

  if (project.ownerId.toString() === targetUserId) {
    throw new AppError(400, 'CANNOT_REMOVE_OWNER', 'Cannot remove the project owner from the project.');
  }

  const exists = project.members.some((m) => m.userId.toString() === targetUserId);
  if (!exists) {
    throw new AppError(404, 'MEMBER_NOT_FOUND', 'User is not a member of this project.');
  }

  await Project.updateOne(
    { _id: project._id },
    { $pull: { members: { userId: new Types.ObjectId(targetUserId) } } }
  );
  await User.updateOne({ _id: targetUserId }, { $pull: { assignedProjects: project._id } });
  await Task.updateMany(
    { projectId: project._id, assigneeId: new Types.ObjectId(targetUserId), status: { $ne: 'done' } },
    { $set: { assigneeId: null } }
  );
  await invalidateProjectRoleCache(projectId, targetUserId);

  return { projectId, removedUserId: targetUserId };
}
