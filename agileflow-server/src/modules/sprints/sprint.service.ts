import mongoose, { Types } from 'mongoose';
import { Sprint } from '../../models/Sprint';
import { Task } from '../../models/Task';
import { emitToProject } from '../../sockets/socketServer';
import { AppError } from '../../utils/errors';
import { recordActivity } from '../activity/activity.service';

export async function listSprints(projectId: string) {
  return Sprint.find({ projectId: new Types.ObjectId(projectId) })
    .sort({ status: 1, startDate: -1 })
    .lean();
}

export async function createSprint(
  projectId: string,
  input: { name: string; goal?: string; startDate: Date; endDate: Date }
) {
  if (input.endDate <= input.startDate) {
    throw new AppError(400, 'INVALID_SPRINT_DATES', 'endDate must be strictly later than startDate.');
  }

  const sprint = await Sprint.create({
    projectId: new Types.ObjectId(projectId),
    name: input.name,
    goal: input.goal ?? '',
    startDate: input.startDate,
    endDate: input.endDate,
    status: 'planned',
  });

  emitToProject(projectId, 'sprint_updated', {
    event: 'sprint_updated',
    action: 'CREATED',
    sprintId: sprint._id.toString(),
    sprint: sprint.toObject(),
  });

  return sprint.toObject();
}

export async function startSprint(
  projectId: string,
  sprintId: string,
  actorId: string,
  dates?: { startDate?: Date; endDate?: Date }
) {
  if (!Types.ObjectId.isValid(sprintId)) {
    throw new AppError(400, 'INVALID_SPRINT_ID', 'Invalid sprintId format.');
  }

  const sprint = await Sprint.findOne({ _id: sprintId, projectId });
  if (!sprint) {
    throw new AppError(404, 'SPRINT_NOT_FOUND', 'Sprint not found.');
  }

  if (sprint.status !== 'planned') {
    throw new AppError(400, 'INVALID_SPRINT_TRANSITION', `Cannot start sprint in '${sprint.status}' status.`);
  }

  const taskCount = await Task.countDocuments({ projectId, sprintId: sprint._id });
  if (taskCount === 0) {
    throw new AppError(400, 'EMPTY_SPRINT', 'Cannot start a sprint with zero tasks.');
  }

  const nextStart = dates?.startDate ?? sprint.startDate;
  const nextEnd = dates?.endDate ?? sprint.endDate;
  if (nextEnd <= nextStart) {
    throw new AppError(400, 'INVALID_SPRINT_DATES', 'endDate must be strictly later than startDate.');
  }

  sprint.startDate = nextStart;
  sprint.endDate = nextEnd;
  sprint.status = 'active';

  try {
    await sprint.save();
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code: number }).code === 11000
    ) {
      throw new AppError(
        409,
        'ACTIVE_SPRINT_ALREADY_EXISTS',
        'Another sprint is already active for this project.'
      );
    }
    throw err;
  }

  await recordActivity({
    projectId,
    userId: actorId,
    action: 'SPRINT_STARTED',
    metadata: {
      sprintId: sprint._id.toString(),
      sprintName: sprint.name,
    },
  });

  emitToProject(projectId, 'sprint_updated', {
    event: 'sprint_updated',
    action: 'STARTED',
    sprintId: sprint._id.toString(),
    sprint: sprint.toObject(),
  });

  return sprint.toObject();
}

export async function completeSprint(
  projectId: string,
  sprintId: string,
  actorId: string,
  input: { rolloverTarget: 'BACKLOG' | 'NEXT_SPRINT'; targetSprintId?: string | null }
) {
  if (!Types.ObjectId.isValid(sprintId)) {
    throw new AppError(400, 'INVALID_SPRINT_ID', 'Invalid sprintId format.');
  }

  const sprint = await Sprint.findOne({ _id: sprintId, projectId });
  if (!sprint) {
    throw new AppError(404, 'SPRINT_NOT_FOUND', 'Sprint not found.');
  }

  if (sprint.status !== 'active') {
    throw new AppError(400, 'SPRINT_NOT_ACTIVE', 'Only an active sprint can be completed.');
  }

  if (input.rolloverTarget === 'NEXT_SPRINT') {
    if (!input.targetSprintId || !Types.ObjectId.isValid(input.targetSprintId)) {
      throw new AppError(400, 'INVALID_TARGET_SPRINT', 'Valid targetSprintId is required.');
    }
    if (input.targetSprintId === sprintId) {
      throw new AppError(400, 'INVALID_TARGET_SPRINT', 'Target sprint cannot be the completing sprint.');
    }
    const target = await Sprint.findOne({
      _id: input.targetSprintId,
      projectId,
      status: 'planned',
    }).lean();
    if (!target) {
      throw new AppError(404, 'TARGET_SPRINT_NOT_FOUND', 'Target planned sprint not found.');
    }
  }

  // Execute completion & rollover; use Mongoose session if replica set is available, else sequential atomic updates
  const allTasks = await Task.find({ projectId, sprintId: sprint._id }).lean();
  const doneTasks = allTasks.filter((t) => t.status === 'done');
  const incompleteTasks = allTasks.filter((t) => t.status !== 'done');

  const completedStoryPoints = doneTasks.reduce((acc, t) => acc + t.storyPoints, 0);
  const rolledOverStoryPoints = incompleteTasks.reduce((acc, t) => acc + t.storyPoints, 0);
  const rolledOverTaskIds = incompleteTasks.map((t) => t._id.toString());

  const runCompletion = async (session: mongoose.ClientSession | null) => {
    const opts = session ? { session } : {};
    await Sprint.updateOne({ _id: sprint._id }, { $set: { status: 'completed' } }, opts);

    if (incompleteTasks.length > 0) {
      if (input.rolloverTarget === 'BACKLOG') {
        const lastBacklog = await Task.findOne({ projectId, sprintId: null })
          .sort({ orderIndex: -1 })
          .select('orderIndex')
          .lean();
        let nextOrder = lastBacklog ? lastBacklog.orderIndex + 1024 : 1024;

        for (const task of incompleteTasks) {
          await Task.updateOne(
            { _id: task._id },
            {
              $set: {
                sprintId: null,
                status: 'backlog',
                orderIndex: nextOrder,
                completedAt: null,
              },
              $inc: { __v: 1 },
            },
            opts
          );
          nextOrder += 1024;
        }
      } else {
        const targetId = new Types.ObjectId(input.targetSprintId!);
        const lastTarget = await Task.findOne({ projectId, sprintId: targetId, status: 'todo' })
          .sort({ orderIndex: -1 })
          .select('orderIndex')
          .lean();
        let nextOrder = lastTarget ? lastTarget.orderIndex + 1024 : 1024;

        for (const task of incompleteTasks) {
          await Task.updateOne(
            { _id: task._id },
            {
              $set: {
                sprintId: targetId,
                status: 'todo',
                orderIndex: nextOrder,
                completedAt: null,
              },
              $inc: { __v: 1 },
            },
            opts
          );
          nextOrder += 1024;
        }
      }
    }
  };

  try {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await runCompletion(session);
      });
    } catch (txErr: unknown) {
      // Standalone MongoDB (e.g. without replica set) throws code 20 / IllegalOperation for transactions
      const msg = txErr instanceof Error ? txErr.message : '';
      if (msg.includes('Transaction numbers are only allowed on a replica set')) {
        await runCompletion(null);
      } else {
        throw txErr;
      }
    } finally {
      await session.endSession();
    }
  } catch (err) {
    throw err;
  }

  await recordActivity({
    projectId,
    userId: actorId,
    action: 'SPRINT_COMPLETED',
    metadata: {
      sprintId: sprint._id.toString(),
      sprintName: sprint.name,
      completedTasksCount: doneTasks.length,
      completedStoryPoints,
      rolledOverTasksCount: incompleteTasks.length,
      rolledOverStoryPoints,
      rolloverTarget: input.rolloverTarget,
    },
  });

  emitToProject(projectId, 'sprint_updated', {
    event: 'sprint_updated',
    action: 'COMPLETED',
    sprintId: sprint._id.toString(),
    rolloverTarget: input.rolloverTarget,
    targetSprintId: input.targetSprintId ?? null,
    rolledOverTaskIds,
  });

  return {
    completedSprint: {
      _id: sprint._id.toString(),
      status: 'completed',
    },
    summary: {
      completedTasksCount: doneTasks.length,
      completedStoryPoints,
      rolledOverTasksCount: incompleteTasks.length,
      rolledOverStoryPoints,
    },
  };
}

export async function deletePlannedSprint(projectId: string, sprintId: string) {
  if (!Types.ObjectId.isValid(sprintId)) {
    throw new AppError(400, 'INVALID_SPRINT_ID', 'Invalid sprintId format.');
  }

  const sprint = await Sprint.findOne({ _id: sprintId, projectId });
  if (!sprint) {
    throw new AppError(404, 'SPRINT_NOT_FOUND', 'Sprint not found.');
  }
  if (sprint.status !== 'planned') {
    throw new AppError(400, 'CANNOT_DELETE_SPRINT', 'Only planned sprints can be deleted.');
  }

  // Move any tasks in that planned sprint back to backlog
  await Task.updateMany(
    { projectId, sprintId: sprint._id },
    { $set: { sprintId: null, status: 'backlog' } }
  );
  await Sprint.deleteOne({ _id: sprint._id });

  emitToProject(projectId, 'sprint_updated', {
    event: 'sprint_updated',
    action: 'DELETED',
    sprintId: sprint._id.toString(),
  });

  return { deletedSprintId: sprint._id.toString() };
}
