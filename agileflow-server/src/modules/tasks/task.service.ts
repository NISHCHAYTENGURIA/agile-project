import { Types } from 'mongoose';
import { AuthContext } from '../../types/express';
import { hasPermission } from '../../config/permissions';
import { Project } from '../../models/Project';
import { Sprint } from '../../models/Sprint';
import { ITask, Task, TaskPriority, TaskStatus, TaskType } from '../../models/Task';
import { emitToProject } from '../../sockets/socketServer';
import { AppError } from '../../utils/errors';
import { recordActivity } from '../activity/activity.service';

const ORDER_STEP = 1024;
const PRECISION_THRESHOLD = 0.0001;

function serializeTask(task: ITask | (Record<string, unknown> & { _id: Types.ObjectId })) {
  const raw = 'toObject' in task && typeof task.toObject === 'function' ? task.toObject() : task;
  const assigneePop =
    raw.assigneeId && typeof raw.assigneeId === 'object' && '_id' in raw.assigneeId
      ? (raw.assigneeId as { _id: Types.ObjectId; name: string; email?: string; avatar?: string | null })
      : null;

  const reporterPop =
    raw.reporterId && typeof raw.reporterId === 'object' && '_id' in raw.reporterId
      ? (raw.reporterId as { _id: Types.ObjectId; name: string; email?: string; avatar?: string | null })
      : null;

  return {
    _id: raw._id.toString(),
    projectId: raw.projectId.toString(),
    sprintId: raw.sprintId ? raw.sprintId.toString() : null,
    issueKey: raw.issueKey,
    title: raw.title,
    description: raw.description,
    type: raw.type,
    status: raw.status,
    priority: raw.priority,
    storyPoints: raw.storyPoints,
    assigneeId: assigneePop ? assigneePop._id.toString() : raw.assigneeId ? raw.assigneeId.toString() : null,
    assignee: assigneePop
      ? {
          _id: assigneePop._id.toString(),
          name: assigneePop.name,
          avatar: assigneePop.avatar ?? null,
        }
      : null,
    reporterId: reporterPop ? reporterPop._id.toString() : raw.reporterId.toString(),
    reporter: reporterPop
      ? {
          _id: reporterPop._id.toString(),
          name: reporterPop.name,
          avatar: reporterPop.avatar ?? null,
        }
      : null,
    dueDate: raw.dueDate ?? null,
    orderIndex: raw.orderIndex,
    completedAt: raw.completedAt ?? null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    __v: raw.__v,
  };
}

async function fetchPopulatedTask(taskId: string | Types.ObjectId) {
  const doc = await Task.findById(taskId)
    .populate('assigneeId', 'name email avatar')
    .populate('reporterId', 'name email avatar')
    .lean();
  return doc ? serializeTask(doc) : null;
}

async function validateAssigneeInProject(projectId: string, assigneeId: string | null | undefined) {
  if (!assigneeId) return null;
  if (!Types.ObjectId.isValid(assigneeId)) {
    throw new AppError(400, 'INVALID_ASSIGNEE_ID', 'Invalid assigneeId format.');
  }
  const project = await Project.findById(projectId).select('members').lean();
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
  }
  const isMember = project.members.some((m) => m.userId.toString() === assigneeId);
  if (!isMember) {
    throw new AppError(400, 'ASSIGNEE_NOT_IN_PROJECT', 'Assignee must be a member of this project.');
  }
  return new Types.ObjectId(assigneeId);
}

async function validateSprintInProject(projectId: string, sprintId: string | null | undefined) {
  if (!sprintId) return null;
  if (!Types.ObjectId.isValid(sprintId)) {
    throw new AppError(400, 'INVALID_SPRINT_ID', 'Invalid sprintId format.');
  }
  const sprint = await Sprint.findOne({ _id: sprintId, projectId }).select('_id status').lean();
  if (!sprint) {
    throw new AppError(404, 'SPRINT_NOT_FOUND', 'Sprint not found in this project.');
  }
  return sprint._id;
}

async function normalizeColumnOrderIfNeeded(
  projectId: string,
  sprintId: Types.ObjectId | null,
  status: TaskStatus
) {
  const columnTasks = await Task.find({ projectId, sprintId, status })
    .sort({ orderIndex: 1 })
    .select('_id orderIndex __v')
    .lean();

  if (columnTasks.length === 0) return;

  let needsReindex = columnTasks[0].orderIndex < PRECISION_THRESHOLD;
  if (!needsReindex) {
    for (let i = 1; i < columnTasks.length; i++) {
      if (Math.abs(columnTasks[i].orderIndex - columnTasks[i - 1].orderIndex) < PRECISION_THRESHOLD) {
        needsReindex = true;
        break;
      }
    }
  }

  if (!needsReindex) return;

  const bulkOps = columnTasks.map((t, idx) => ({
    updateOne: {
      filter: { _id: t._id },
      update: {
        $set: { orderIndex: (idx + 1) * ORDER_STEP },
        $inc: { __v: 1 },
      },
    },
  }));

  await Task.bulkWrite(bulkOps);

  const refreshed = await Task.find({ projectId, sprintId, status })
    .sort({ orderIndex: 1 })
    .select('_id orderIndex __v')
    .lean();

  emitToProject(projectId, 'board_reindexed', {
    event: 'board_reindexed',
    sprintId: sprintId ? sprintId.toString() : null,
    status,
    positions: refreshed.map((t) => ({
      taskId: t._id.toString(),
      orderIndex: t.orderIndex,
      __v: t.__v,
    })),
  });
}

export async function createTask(
  projectId: string,
  reporterId: string,
  input: {
    sprintId?: string | null;
    title: string;
    description?: string;
    type?: TaskType;
    status?: TaskStatus;
    priority?: TaskPriority;
    storyPoints?: number;
    assigneeId?: string | null;
    dueDate?: Date | null;
  }
) {
  const validatedSprintId = await validateSprintInProject(projectId, input.sprintId);
  const validatedAssigneeId = await validateAssigneeInProject(projectId, input.assigneeId);

  const targetStatus: TaskStatus = input.status ?? (validatedSprintId ? 'todo' : 'backlog');

  // Atomically increment issueCounter on Project to guarantee unique sequential issueKey
  const updatedProject = await Project.findByIdAndUpdate(
    projectId,
    { $inc: { issueCounter: 1 } },
    { new: true, select: 'key issueCounter' }
  );

  if (!updatedProject) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
  }

  const issueKey = `${updatedProject.key}-${updatedProject.issueCounter}`;

  const lastTask = await Task.findOne({
    projectId,
    sprintId: validatedSprintId,
    status: targetStatus,
  })
    .sort({ orderIndex: -1 })
    .select('orderIndex')
    .lean();

  const orderIndex = lastTask ? lastTask.orderIndex + ORDER_STEP : ORDER_STEP;

  const task = await Task.create({
    projectId: new Types.ObjectId(projectId),
    sprintId: validatedSprintId,
    issueKey,
    title: input.title,
    description: input.description ?? '',
    type: input.type ?? 'task',
    status: targetStatus,
    priority: input.priority ?? 'medium',
    storyPoints: input.storyPoints ?? 0,
    assigneeId: validatedAssigneeId,
    reporterId: new Types.ObjectId(reporterId),
    dueDate: input.dueDate ?? null,
    orderIndex,
  });

  const populated = await fetchPopulatedTask(task._id);
  const activityLog = await recordActivity({
    projectId,
    taskId: task._id,
    userId: reporterId,
    action: 'TASK_CREATED',
    metadata: {
      issueKey,
      title: task.title,
      storyPoints: task.storyPoints,
    },
  });

  emitToProject(projectId, 'task_created', {
    event: 'task_created',
    task: populated,
    activityLog,
  });

  return populated;
}

export async function listTasks(
  projectId: string,
  filters: {
    sprintId?: string;
    assigneeId?: string;
    status?: string;
    priority?: string;
    search?: string;
  }
) {
  const query: Record<string, unknown> = {
    projectId: new Types.ObjectId(projectId),
  };

  if (filters.sprintId !== undefined) {
    if (filters.sprintId === 'null' || filters.sprintId === '') {
      query.sprintId = null;
    } else {
      if (!Types.ObjectId.isValid(filters.sprintId)) {
        throw new AppError(400, 'INVALID_FILTER', 'Invalid sprintId ObjectId filter.');
      }
      query.sprintId = new Types.ObjectId(filters.sprintId);
    }
  }

  if (filters.assigneeId) {
    if (filters.assigneeId === 'unassigned') {
      query.assigneeId = null;
    } else {
      if (!Types.ObjectId.isValid(filters.assigneeId)) {
        throw new AppError(400, 'INVALID_FILTER', 'Invalid assigneeId ObjectId filter.');
      }
      query.assigneeId = new Types.ObjectId(filters.assigneeId);
    }
  }

  if (filters.status) {
    query.status = filters.status;
  }

  if (filters.priority) {
    query.priority = filters.priority;
  }

  if (filters.search && filters.search.trim()) {
    const regex = new RegExp(filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ title: regex }, { issueKey: regex }];
  }

  const tasks = await Task.find(query)
    .sort({ orderIndex: 1 })
    .populate('assigneeId', 'name email avatar')
    .populate('reporterId', 'name email avatar')
    .lean();

  return tasks.map((t) => serializeTask(t));
}

export async function getTaskById(projectId: string, taskId: string) {
  if (!Types.ObjectId.isValid(taskId)) {
    throw new AppError(400, 'INVALID_TASK_ID', 'Invalid taskId format.');
  }

  const task = await Task.findOne({ _id: taskId, projectId })
    .populate('assigneeId', 'name email avatar')
    .populate('reporterId', 'name email avatar')
    .lean();

  if (!task) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found.');
  }

  return serializeTask(task);
}

export async function moveTask(
  projectId: string,
  taskId: string,
  authContext: AuthContext,
  input: {
    status: TaskStatus;
    orderIndex: number;
    sprintId?: string | null;
    version: number;
    mutationId?: string;
  }
) {
  if (!Types.ObjectId.isValid(taskId)) {
    throw new AppError(400, 'INVALID_TASK_ID', 'Invalid taskId format.');
  }

  const task = await Task.findOne({ _id: taskId, projectId });
  if (!task) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found.');
  }

  // Enforce backlog:prioritize if moving a task across sprints or between backlog and sprint
  const currentSprintStr = task.sprintId ? task.sprintId.toString() : null;
  const incomingSprintStr = input.sprintId === undefined ? currentSprintStr : input.sprintId;
  if (incomingSprintStr !== currentSprintStr) {
    if (!hasPermission(authContext.globalRole, authContext.projectRole, 'backlog:prioritize')) {
      throw new AppError(
        403,
        'FORBIDDEN',
        `Role '${authContext.projectRole ?? authContext.globalRole}' cannot move tasks across sprints or backlog.`
      );
    }
  }

  if (task.__v !== input.version) {
    const latest = await fetchPopulatedTask(task._id);
    throw new AppError(
      409,
      'OPTIMISTIC_LOCK_CONFLICT',
      'Task was updated by another user.',
      latest ? [latest] : []
    );
  }

  const nextSprintId =
    input.sprintId === undefined ? task.sprintId : await validateSprintInProject(projectId, input.sprintId);

  const prevStatus = task.status;
  const prevSprintId = task.sprintId ? task.sprintId.toString() : null;
  const nextSprintStr = nextSprintId ? nextSprintId.toString() : null;

  task.status = input.status;
  task.orderIndex = input.orderIndex;
  task.sprintId = nextSprintId;
  task.increment();

  try {
    await task.save();
  } catch (err) {
    if (err instanceof Error && err.name === 'VersionError') {
      const latest = await fetchPopulatedTask(task._id);
      throw new AppError(
        409,
        'OPTIMISTIC_LOCK_CONFLICT',
        'Task was updated by another user.',
        latest ? [latest] : []
      );
    }
    throw err;
  }

  await normalizeColumnOrderIfNeeded(projectId, nextSprintId, input.status);

  const populated = await fetchPopulatedTask(task._id);

  let activityLog = null;
  if (prevSprintId !== nextSprintStr) {
    activityLog = await recordActivity({
      projectId,
      taskId: task._id,
      userId: authContext.userId,
      action: 'SPRINT_ASSIGNED',
      metadata: {
        issueKey: task.issueKey,
        fromSprintId: prevSprintId,
        toSprintId: nextSprintStr,
      },
    });
  } else if (prevStatus !== input.status) {
    activityLog = await recordActivity({
      projectId,
      taskId: task._id,
      userId: authContext.userId,
      action: 'STATUS_CHANGED',
      metadata: {
        issueKey: task.issueKey,
        from: prevStatus,
        to: input.status,
      },
    });
  }

  emitToProject(projectId, 'task_moved', {
    event: 'task_moved',
    mutationId: input.mutationId ?? null,
    actorId: authContext.userId,
    task: populated,
    activityLog,
  });

  return populated;
}

export async function updateTask(
  projectId: string,
  taskId: string,
  authContext: AuthContext,
  input: {
    title?: string;
    description?: string;
    type?: TaskType;
    status?: TaskStatus;
    priority?: TaskPriority;
    storyPoints?: number;
    assigneeId?: string | null;
    sprintId?: string | null;
    dueDate?: Date | null;
    orderIndex?: number;
    version: number;
  }
) {
  if (!Types.ObjectId.isValid(taskId)) {
    throw new AppError(400, 'INVALID_TASK_ID', 'Invalid taskId format.');
  }

  const task = await Task.findOne({ _id: taskId, projectId });
  if (!task) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found.');
  }

  if (task.__v !== input.version) {
    const latest = await fetchPopulatedTask(task._id);
    throw new AppError(
      409,
      'OPTIMISTIC_LOCK_CONFLICT',
      'Task was updated by another user.',
      latest ? [latest] : []
    );
  }

  const prevStatus = task.status;
  const prevAssignee = task.assigneeId ? task.assigneeId.toString() : null;
  const prevPoints = task.storyPoints;
  const prevSprint = task.sprintId ? task.sprintId.toString() : null;

  if (input.sprintId !== undefined) {
    const incomingSprintStr = input.sprintId ?? null;
    if (incomingSprintStr !== prevSprint) {
      if (!hasPermission(authContext.globalRole, authContext.projectRole, 'backlog:prioritize')) {
        throw new AppError(403, 'FORBIDDEN', 'Only Product Owner, Scrum Master, or Admin can assign sprints.');
      }
      task.sprintId = await validateSprintInProject(projectId, input.sprintId);
      // Automatically transition backlog <-> todo when moving into or out of sprint unless status explicitly passed
      if (!input.status) {
        if (task.sprintId && task.status === 'backlog') {
          task.status = 'todo';
        } else if (!task.sprintId) {
          task.status = 'backlog';
        }
      }
    }
  }

  if (input.assigneeId !== undefined) {
    task.assigneeId = await validateAssigneeInProject(projectId, input.assigneeId);
  }
  if (input.title !== undefined) task.title = input.title;
  if (input.description !== undefined) task.description = input.description;
  if (input.type !== undefined) task.type = input.type;
  if (input.status !== undefined) task.status = input.status;
  if (input.priority !== undefined) task.priority = input.priority;
  if (input.storyPoints !== undefined) task.storyPoints = input.storyPoints;
  if (input.dueDate !== undefined) task.dueDate = input.dueDate;
  if (input.orderIndex !== undefined) task.orderIndex = input.orderIndex;

  task.increment();

  try {
    await task.save();
  } catch (err) {
    if (err instanceof Error && err.name === 'VersionError') {
      const latest = await fetchPopulatedTask(task._id);
      throw new AppError(
        409,
        'OPTIMISTIC_LOCK_CONFLICT',
        'Task was updated by another user.',
        latest ? [latest] : []
      );
    }
    throw err;
  }

  const populated = await fetchPopulatedTask(task._id);

  // Record granular activity logs
  const newAssignee = task.assigneeId ? task.assigneeId.toString() : null;
  const newSprint = task.sprintId ? task.sprintId.toString() : null;

  if (prevSprint !== newSprint) {
    await recordActivity({
      projectId,
      taskId: task._id,
      userId: authContext.userId,
      action: 'SPRINT_ASSIGNED',
      metadata: { issueKey: task.issueKey, fromSprintId: prevSprint, toSprintId: newSprint },
    });
  } else if (prevStatus !== task.status) {
    await recordActivity({
      projectId,
      taskId: task._id,
      userId: authContext.userId,
      action: 'STATUS_CHANGED',
      metadata: { issueKey: task.issueKey, from: prevStatus, to: task.status },
    });
  } else if (prevAssignee !== newAssignee) {
    await recordActivity({
      projectId,
      taskId: task._id,
      userId: authContext.userId,
      action: 'ASSIGNEE_CHANGED',
      metadata: { issueKey: task.issueKey, from: prevAssignee, to: newAssignee },
    });
  } else if (prevPoints !== task.storyPoints) {
    await recordActivity({
      projectId,
      taskId: task._id,
      userId: authContext.userId,
      action: 'STORY_POINTS_CHANGED',
      metadata: { issueKey: task.issueKey, from: prevPoints, to: task.storyPoints },
    });
  } else {
    await recordActivity({
      projectId,
      taskId: task._id,
      userId: authContext.userId,
      action: 'TASK_UPDATED',
      metadata: { issueKey: task.issueKey },
    });
  }

  emitToProject(projectId, 'task_updated', {
    event: 'task_updated',
    task: populated,
  });

  return populated;
}

export async function deleteTask(projectId: string, taskId: string) {
  if (!Types.ObjectId.isValid(taskId)) {
    throw new AppError(400, 'INVALID_TASK_ID', 'Invalid taskId format.');
  }

  const task = await Task.findOneAndDelete({ _id: taskId, projectId });
  if (!task) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found.');
  }

  emitToProject(projectId, 'task_deleted', {
    event: 'task_deleted',
    deletedTaskId: task._id.toString(),
    issueKey: task.issueKey,
  });

  return {
    deletedTaskId: task._id.toString(),
    issueKey: task.issueKey,
  };
}
