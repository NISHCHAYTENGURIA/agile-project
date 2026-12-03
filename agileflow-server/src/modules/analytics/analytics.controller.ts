import { Request, Response, NextFunction } from 'express';
import { sendSuccess } from '../../utils/errors';
import { getParam } from '../../utils/params';
import * as analyticsService from './analytics.service';

export async function getAnalytics(req: Request, res: Response, next: NextFunction) {
  try {
    const sprintId = typeof req.query.sprintId === 'string' ? req.query.sprintId : undefined;
    const velocityLimit =
      typeof req.query.velocityLimit === 'string' ? Number(req.query.velocityLimit) : 5;

    const data = await analyticsService.getProjectAnalytics(getParam(req, 'projectId'), {
      sprintId,
      velocityLimit: Number.isFinite(velocityLimit) ? velocityLimit : 5,
    });
    return sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}
