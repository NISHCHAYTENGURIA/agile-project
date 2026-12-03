import { Request, Response, NextFunction } from 'express';
import { sendSuccess } from '../../utils/errors';
import { getParam } from '../../utils/params';
import * as sprintService from './sprint.service';

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const sprints = await sprintService.listSprints(getParam(req, 'projectId'));
    return sendSuccess(res, sprints);
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const sprint = await sprintService.createSprint(getParam(req, 'projectId'), req.body);
    return sendSuccess(res, sprint, 201);
  } catch (err) {
    next(err);
  }
}

export async function start(req: Request, res: Response, next: NextFunction) {
  try {
    const sprint = await sprintService.startSprint(
      getParam(req, 'projectId'),
      getParam(req, 'sprintId'),
      req.authContext!.userId,
      req.body
    );
    return sendSuccess(res, sprint);
  } catch (err) {
    next(err);
  }
}

export async function complete(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await sprintService.completeSprint(
      getParam(req, 'projectId'),
      getParam(req, 'sprintId'),
      req.authContext!.userId,
      req.body
    );
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await sprintService.deletePlannedSprint(
      getParam(req, 'projectId'),
      getParam(req, 'sprintId')
    );
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}
