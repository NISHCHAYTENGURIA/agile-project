import { Types } from 'mongoose';
import { Sprint } from '../../models/Sprint';
import { Task } from '../../models/Task';
import { AppError } from '../../utils/errors';

function toUtcDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function enumerateDays(startDate: Date, endDate: Date): string[] {
  const start = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate()));
  const end = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate()));
  const days: string[] = [];
  const cursor = new Date(start);
  while (cursor <= end && days.length < 180) {
    days.push(toUtcDateString(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

export async function getProjectAnalytics(
  projectId: string,
  options: { sprintId?: string; velocityLimit?: number }
) {
  const projectObjectId = new Types.ObjectId(projectId);
  const velocityLimit = Math.min(Math.max(options.velocityLimit ?? 5, 1), 20);

  let targetSprint = null;
  if (options.sprintId) {
    if (!Types.ObjectId.isValid(options.sprintId)) {
      throw new AppError(400, 'INVALID_SPRINT_ID', 'Invalid sprintId parameter.');
    }
    targetSprint = await Sprint.findOne({ _id: options.sprintId, projectId: projectObjectId }).lean();
    if (!targetSprint) {
      throw new AppError(404, 'SPRINT_NOT_FOUND', 'Sprint not found.');
    }
  } else {
    targetSprint =
      (await Sprint.findOne({ projectId: projectObjectId, status: 'active' }).lean()) ??
      (await Sprint.findOne({ projectId: projectObjectId, status: 'completed' })
        .sort({ endDate: -1 })
        .lean()) ??
      (await Sprint.findOne({ projectId: projectObjectId }).sort({ createdAt: -1 }).lean());
  }

  // 1. Burndown computation
  let burndown = {
    sprintId: null as string | null,
    sprintName: 'No Sprint Selected',
    totalPoints: 0,
    series: [] as Array<{ date: string; idealRemaining: number; actualRemaining: number | null }>,
  };

  let distribution = {
    byStatus: [] as Array<{ status: string; taskCount: number; storyPoints: number }>,
    byPriority: [] as Array<{ priority: string; taskCount: number; storyPoints: number }>,
    byAssignee: [] as Array<{
      assigneeId: string | null;
      name: string;
      taskCount: number;
      storyPoints: number;
      completedPoints: number;
    }>,
  };

  if (targetSprint) {
    const dailyCompletions = await Task.aggregate<{ _id: string; points: number }>([
      {
        $match: {
          projectId: projectObjectId,
          sprintId: targetSprint._id,
        },
      },
      {
        $group: {
          _id: {
            $cond: [
              { $and: [{ $eq: ['$status', 'done'] }, { $ne: ['$completedAt', null] }] },
              { $dateToString: { format: '%Y-%m-%d', date: '$completedAt' } },
              'UNCOMPLETED',
            ],
          },
          points: { $sum: '$storyPoints' },
        },
      },
    ]);

    const totalPoints = dailyCompletions.reduce((sum, bucket) => sum + bucket.points, 0);
    const completionByDate = new Map<string, number>();
    let preSprintCompleted = 0;

    const days = enumerateDays(new Date(targetSprint.startDate), new Date(targetSprint.endDate));
    const startDay = days[0] ?? toUtcDateString(new Date(targetSprint.startDate));

    for (const bucket of dailyCompletions) {
      if (bucket._id === 'UNCOMPLETED') continue;
      if (bucket._id < startDay) {
        preSprintCompleted += bucket.points;
      } else {
        completionByDate.set(bucket._id, (completionByDate.get(bucket._id) ?? 0) + bucket.points);
      }
    }

    const todayStr = toUtcDateString(new Date());
    const denominator = Math.max(days.length - 1, 1);
    let cumulativeCompleted = preSprintCompleted;

    const series = days.map((dateStr, idx) => {
      const idealRemaining = Number((totalPoints * (1 - idx / denominator)).toFixed(1));
      const isFuture = targetSprint.status !== 'completed' && dateStr > todayStr;
      if (isFuture) {
        return { date: dateStr, idealRemaining, actualRemaining: null };
      }
      cumulativeCompleted += completionByDate.get(dateStr) ?? 0;
      const actualRemaining = Math.max(0, totalPoints - cumulativeCompleted);
      return { date: dateStr, idealRemaining, actualRemaining };
    });

    burndown = {
      sprintId: targetSprint._id.toString(),
      sprintName: targetSprint.name,
      totalPoints,
      series,
    };

    // 3. Task Distribution ($facet aggregation)
    const [facetResult] = await Task.aggregate<{
      byStatus: Array<{ status: string; taskCount: number; storyPoints: number }>;
      byPriority: Array<{ priority: string; taskCount: number; storyPoints: number }>;
      byAssignee: Array<{
        assigneeId: Types.ObjectId | null;
        name: string;
        taskCount: number;
        storyPoints: number;
        completedPoints: number;
      }>;
    }>([
      {
        $match: {
          projectId: projectObjectId,
          sprintId: targetSprint._id,
        },
      },
      {
        $facet: {
          byStatus: [
            {
              $group: {
                _id: '$status',
                taskCount: { $sum: 1 },
                storyPoints: { $sum: '$storyPoints' },
              },
            },
            { $project: { _id: 0, status: '$_id', taskCount: 1, storyPoints: 1 } },
          ],
          byPriority: [
            {
              $group: {
                _id: '$priority',
                taskCount: { $sum: 1 },
                storyPoints: { $sum: '$storyPoints' },
              },
            },
            { $project: { _id: 0, priority: '$_id', taskCount: 1, storyPoints: 1 } },
          ],
          byAssignee: [
            {
              $group: {
                _id: '$assigneeId',
                taskCount: { $sum: 1 },
                storyPoints: { $sum: '$storyPoints' },
                completedPoints: {
                  $sum: { $cond: [{ $eq: ['$status', 'done'] }, '$storyPoints', 0] },
                },
              },
            },
            {
              $lookup: {
                from: 'users',
                localField: '_id',
                foreignField: '_id',
                as: 'user',
              },
            },
            {
              $project: {
                _id: 0,
                assigneeId: '$_id',
                name: { $ifNull: [{ $arrayElemAt: ['$user.name', 0] }, 'Unassigned'] },
                taskCount: 1,
                storyPoints: 1,
                completedPoints: 1,
              },
            },
          ],
        },
      },
    ]);

    if (facetResult) {
      distribution = {
        byStatus: facetResult.byStatus,
        byPriority: facetResult.byPriority,
        byAssignee: facetResult.byAssignee.map((a) => ({
          ...a,
          assigneeId: a.assigneeId ? a.assigneeId.toString() : null,
        })),
      };
    }
  }

  // 2. Team Velocity across last N completed sprints
  const velocityRows = await Sprint.aggregate<{
    sprintId: Types.ObjectId;
    name: string;
    endDate: Date;
    committedPoints: number;
    completedPoints: number;
  }>([
    {
      $match: {
        projectId: projectObjectId,
        status: 'completed',
      },
    },
    { $sort: { endDate: -1 } },
    { $limit: velocityLimit },
    {
      $lookup: {
        from: 'tasks',
        localField: '_id',
        foreignField: 'sprintId',
        as: 'tasks',
      },
    },
    {
      $project: {
        _id: 0,
        sprintId: '$_id',
        name: 1,
        endDate: 1,
        committedPoints: { $sum: '$tasks.storyPoints' },
        completedPoints: {
          $sum: {
            $map: {
              input: {
                $filter: {
                  input: '$tasks',
                  as: 't',
                  cond: { $eq: ['$$t.status', 'done'] },
                },
              },
              as: 'doneTask',
              in: '$$doneTask.storyPoints',
            },
          },
        },
      },
    },
    { $sort: { endDate: 1 } },
  ]);

  const averageVelocity =
    velocityRows.length > 0
      ? Number(
          (
            velocityRows.reduce((sum, s) => sum + s.completedPoints, 0) / velocityRows.length
          ).toFixed(1)
        )
      : 0;

  return {
    burndown,
    velocity: {
      averageVelocity,
      sprints: velocityRows.map((s) => ({
        sprintId: s.sprintId.toString(),
        name: s.name,
        committedPoints: s.committedPoints,
        completedPoints: s.completedPoints,
      })),
    },
    distribution,
  };
}
