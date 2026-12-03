import { Request, Response, NextFunction } from 'express';
import { sendSuccess } from '../../utils/errors';
import { getParam } from '../../utils/params';
import * as activityService from './activity.service';

export async function getActivity(req: Request, res: Response, next: NextFunction) {
  try {
    const projectId = getParam(req, 'projectId');
    const taskId = typeof req.query.taskId === 'string' ? req.query.taskId : undefined;
    const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 50;

    const logs = await activityService.listProjectActivity(projectId, taskId, Number.isFinite(limit) ? limit : 50);
    return sendSuccess(res, logs);
  } catch (err) {
    next(err);
  }
}
