import { Types } from 'mongoose';
import { ActivityAction, ActivityLog } from '../../models/ActivityLog';
import { emitToProject } from '../../sockets/socketServer';

export interface LogActivityInput {
  projectId: string | Types.ObjectId;
  taskId?: string | Types.ObjectId | null;
  userId: string | Types.ObjectId;
  action: ActivityAction;
  metadata?: Record<string, unknown>;
}

export async function recordActivity(input: LogActivityInput, emitEvent = true) {
  const entry = await ActivityLog.create({
    projectId: input.projectId,
    taskId: input.taskId ?? null,
    userId: input.userId,
    action: input.action,
    metadata: input.metadata ?? {},
    timestamp: new Date(),
  });

  const populated = await ActivityLog.findById(entry._id)
    .populate('userId', 'name email avatar')
    .lean();

  if (emitEvent && populated) {
    emitToProject(input.projectId.toString(), 'activity_logged', {
      activityLog: populated,
    });
  }

  return populated ?? entry.toObject();
}

export async function listProjectActivity(projectId: string, taskId?: string, limit = 50) {
  const filter: Record<string, unknown> = {
    projectId: new Types.ObjectId(projectId),
  };

  if (taskId) {
    if (!Types.ObjectId.isValid(taskId)) {
      return [];
    }
    filter.taskId = new Types.ObjectId(taskId);
  }

  return ActivityLog.find(filter)
    .sort({ timestamp: -1 })
    .limit(Math.min(limit, 100))
    .populate('userId', 'name email avatar')
    .lean();
}
